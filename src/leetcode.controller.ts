import { Request, Response } from 'express';
import type { LeetcodeService } from './leetcode.service';
import { ICodeLang } from './leetcode.interface';
import { ExplainValidation, SearchValidation } from './leetcode.validation';
import { AppError, fmtRes } from './utils';

export class LeetcodeController {
  constructor(private leetcodeService: LeetcodeService) {}

  explainLeetQuest = async (req: Request, res: Response) => {
    const parsed = ExplainValidation.parse(req.query);
    const { url, codelang } = parsed as { url: string; codelang: ICodeLang };

    try {
      const slug = this.leetcodeService.getSlugFromUrl(url);
      let dbQuestion = await this.leetcodeService.getQuestFromDB(slug);

      if (!dbQuestion || !dbQuestion.questionId) {
        dbQuestion = await this.leetcodeService.fetchQuestionDetailsFromLeetCode(slug);
      }
      const solution = await this.leetcodeService.getQuestAnsFromDB(slug, codelang);
      let explain = solution?.llmRes;
      if (!solution || !solution.llmRes) {
        const question = `Problem Title: ${dbQuestion.questionTitle}\n Problem Statement:\n${dbQuestion.content}`;
        explain = await this.leetcodeService.getExplanation(codelang, question, dbQuestion.questionId);
      }
      return fmtRes(res, explain);
    } catch (error: any) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(error.message || 'unknown', { msg: 'Failed to explain question', apiName: 'explainLeetQuest', debugValues: { url, codelang } }, 400);
    }
  };

  searchLeetCodeQuests = async (req: Request, res: Response) => {
    const { searchKey } = SearchValidation.parse(req.query);
    try {
      const results = await this.leetcodeService.searchQuestionsInDB(searchKey);
      return fmtRes(res, results);
    } catch (error: any) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(error.message || 'unknown', { msg: 'Failed to search question', apiName: 'searchLeetCodeQuests', debugValues: { searchKey } }, 400);
    }
  };
}

export default LeetcodeController;
