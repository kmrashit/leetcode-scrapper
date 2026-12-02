import { Router } from 'express';
import LeetcodeController from './leetcode.controller';

export class LeetcodeRoutes {
  public router: Router = Router();

  constructor(private leetcodeController: LeetcodeController) {
    this.initializeLeetcodeRoutes();
  }

  private initializeLeetcodeRoutes() {
    this.router.get('/explain', this.leetcodeController.explainLeetQuest.bind(this.leetcodeController));
    this.router.get('/search', this.leetcodeController.searchLeetCodeQuests.bind(this.leetcodeController));
  }
}
