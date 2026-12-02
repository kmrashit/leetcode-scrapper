import cors from 'cors';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError, StandaloneLlmClient } from './utils';
import { LeetcodeService } from './leetcode.service';
import { LeetcodeController } from './leetcode.controller';
import { LeetcodeRoutes } from './leetcode.route';

const app = express();
app.use(cors());
app.use(express.json());

const llmClient = new StandaloneLlmClient();
const leetcodeService = new LeetcodeService(llmClient);
const leetcodeController = new LeetcodeController(leetcodeService);
const leetcodeRoutes = new LeetcodeRoutes(leetcodeController);

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'leetcode-service', mongoState: mongoose.connection.readyState });
});

app.use('/services/leetcode', leetcodeRoutes.router);

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ success: false, message: err.message, details: err.details });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({ success: false, message: err.issues.map((i) => i.message).join(', ') });
  }
  return res.status(500).json({ success: false, message: err?.message || 'Internal Server Error' });
});

const PORT = Number(process.env.PORT || 4050);
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/leetcode_service';

async function start() {
  await mongoose.connect(MONGO_URI);
  console.info(`Connected to MongoDB at ${MONGO_URI}`);
  app.listen(PORT, () => {
    console.info(`Standalone leetcode-service listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start leetcode-service:', err);
  process.exit(1);
});
