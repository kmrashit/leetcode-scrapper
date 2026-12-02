import DsaQuestions from './models/dsa-quests.model';
import DsaAnswer from './models/dsa-answers.model';
import { ICodeLang } from './leetcode.interface';
import { AppError, cleanHTML, postJson, type ILLMClient } from './utils';
import * as LEETCODE_MSGS from './leetcode.constants';
import { getQuestAnsPipeline, getQuestByIdsPipeline, searchQuestsPipeline } from './leetcode.queries';

export class LeetcodeService {
  constructor(private llmClient: ILLMClient) {}

  getSlugFromUrl(url: string): string {
    const parts = url.split('problems/');
    if (parts.length < 2 || !parts[1]) {
      throw new AppError('Invalid LeetCode problem URL', { url }, 400);
    }
    return parts[1].split('/')[0];
  }

  private getLeetCookie(): string {
    return process.env.LEET_COOKIE || '';
  }

  async handleExtraSlugs(slugsList: any[]): Promise<boolean> {
    if (!slugsList || slugsList.length === 0) {
      return true;
    }
    try {
      for (const element of slugsList) {
        if (element?.titleSlug) {
          await DsaQuestions.updateOne(
            { titleSlug: element.titleSlug },
            { $setOnInsert: { titleSlug: element.titleSlug } },
            { upsert: true },
          );
        }
      }
      return true;
    } catch (error: any) {
      console.error(error, { msg: LEETCODE_MSGS.ERR.FAILED_TO_STORE_EXTRA_SLUGS, apiName: 'handleExtraSlugs' });
      return false;
    }
  }

  async storeQuestsAnswer(data: any, codelang: ICodeLang, questionId: string | number) {
    try {
      return await DsaAnswer.create({
        questionId: questionId || null,
        codeLang: codelang.toLowerCase(),
        llmRes: data || null,
      });
    } catch (error: any) {
      console.error(error, { msg: LEETCODE_MSGS.ERR.FAILED_TO_STORE_QUEST_ANSWER, apiName: 'storeQuestsAnswer' });
      return false;
    }
  }

  async storeQuestion(data: any): Promise<boolean> {
    try {
      await this.handleExtraSlugs([...(data.similarQuestionList || []), ...(data.nextChallenges || [])]);

      const cleanedContent = cleanHTML(data.content);
      await DsaQuestions.updateOne(
        { titleSlug: data.titleSlug },
        {
          $set: {
            questionId: data.questionId || null,
            difficulty: data.difficulty ? data.difficulty.toLowerCase() : null,
            questionTitle: data.questionTitle || null,
            content: data.content || null,
            cleanedContent: cleanedContent || null,
            categoryTitle: data.categoryTitle || null,
          },
        },
        { upsert: true },
      );
      return true;
    } catch (error: any) {
      console.error(error, { msg: LEETCODE_MSGS.ERR.FAILED_TO_STORE_QUEST, apiName: 'storeQuestion' });
      return false;
    }
  }

  async getQuestFromDB(slug: string): Promise<any> {
    try {
      return DsaQuestions.findOne({ titleSlug: slug }).lean();
    } catch (error: any) {
      throw new AppError(error.message || 'unknown', { msg: LEETCODE_MSGS.ERR.FAILED_TO_FETCH_QUEST_FROM_DB, apiName: 'getQuestFromDB' });
    }
  }

  async getQuestAnsFromDB(slug: string, codeLang: ICodeLang): Promise<any> {
    try {
      const [question] = await DsaQuestions.aggregate(getQuestAnsPipeline(slug, codeLang));
      return question;
    } catch (error: any) {
      throw new AppError(error.message || 'unknown', { msg: LEETCODE_MSGS.ERR.FAILED_TO_FETCH_QUEST_ANS_FROM_DB, apiName: 'getQuestAnsFromDB' });
    }
  }

  async searchQuestionsInDB(searchKey: string): Promise<any[]> {
    try {
      return DsaQuestions.aggregate(searchQuestsPipeline(searchKey));
    } catch (error: any) {
      throw new AppError(error.message || 'unknown', { msg: LEETCODE_MSGS.ERR.FAILED_TO_FETCH_QUEST_FROM_DB, apiName: 'searchQuestionsInDB' });
    }
  }

  async fetchQuestionDetailsFromLeetCode(slug: string) {
    const url = 'https://leetcode.com/graphql';
    const query = {
      query: ` query getQuestionDetail($titleSlug: String!) {
                question(titleSlug: $titleSlug) {
                    titleSlug
                    questionId
                    questionFrontendId
                    questionTitle
                    content
                    categoryTitle
                    difficulty
                    similarQuestionList {
                      difficulty
                      titleSlug
                      questionId
                      title
                    }
                    nextChallenges {
                      difficulty
                      questionId
                      title
                      titleSlug
                    }
                }
            }`,
      variables: { titleSlug: slug },
    };
    try {
      const response = await postJson(url, query, {
        accept: '*/*',
        'accept-language': 'en-US,en;q=0.9',
        cookie: this.getLeetCookie(),
        origin: 'https://leetcode.com',
        referer: `https://leetcode.com/problems/${slug}/description/`,
        'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36',
      });

      const problemDetails = response?.data?.question;
      if (!problemDetails) {
        throw new Error('Question not returned from LeetCode');
      }
      await this.storeQuestion(problemDetails);
      return problemDetails;
    } catch (error: any) {
      throw new AppError(error.message || 'unknown', { msg: LEETCODE_MSGS.ERR.FAILED_TO_FETCH_QUEST_FROM_LEETCODE, apiName: 'fetchQuestionDetailsFromLeetCode' });
    }
  }

  async getExplanation(codeLang: ICodeLang, questionDescription: string, questionId: string | number) {
    try {
      const explainPrompt = `You are a strict DSA assistant. Respond only with: explanation, optimized code, time and space complexity in ${codeLang} language`;
      const llmRes = await this.llmClient.generateResponse(`${explainPrompt} ${questionDescription}`);
      await this.storeQuestsAnswer(llmRes, codeLang, questionId);
      return llmRes;
    } catch (error: any) {
      throw new AppError(error.message || 'unknown', { msg: LEETCODE_MSGS.ERR.FAILED_TO_GET_EXPLANATION, apiName: 'getExplanation' });
    }
  }

  async getQuestByIds(ids: string[]) {
    try {
      return DsaQuestions.aggregate(getQuestByIdsPipeline(ids));
    } catch (error: any) {
      throw new AppError(error.message || 'unknown', { msg: LEETCODE_MSGS.ERR.FAILED_TO_FETCH_QUEST_BY_IDS, apiName: 'getQuestByIds' });
    }
  }
}
