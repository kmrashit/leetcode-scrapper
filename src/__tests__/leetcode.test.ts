import { describe, it, expect, mock } from 'bun:test';
import { LeetcodeService } from '../leetcode.service';
import { ICodeLang } from '../leetcode.interface';
import { searchQuestsPipeline } from '../leetcode.queries';

describe('Standalone LeetcodeService', () => {
  it('should extract problem slug from LeetCode URL', () => {
    const service = new LeetcodeService({ generateResponse: mock(async () => '') });
    expect(service.getSlugFromUrl('https://leetcode.com/problems/two-sum/description/')).toBe('two-sum');
  });

  it('should throw AppError for invalid URL', () => {
    const service = new LeetcodeService({ generateResponse: mock(async () => '') });
    expect(() => service.getSlugFromUrl('https://example.com/no-problem')).toThrow('Invalid LeetCode problem URL');
  });

  it('should build MongoDB search aggregation pipeline without Typesense or Redis', () => {
    const pipeline = searchQuestsPipeline('two sum');
    expect(pipeline.length).toBe(3);
    expect(pipeline[0]).toHaveProperty('$match');
    expect(pipeline[2]).toEqual({ $limit: 20 });
  });

  it('should generate explanation via LLM client', async () => {
    const mockLlm = {
      generateResponse: mock(async () => 'Use a hash map for O(n) lookup.'),
    };
    const service = new LeetcodeService(mockLlm);
    service.storeQuestsAnswer = mock(async () => true as any);

    const res = await service.getExplanation(ICodeLang.PYTHON, 'Two Sum', 1);
    expect(res).toBe('Use a hash map for O(n) lookup.');
    expect(mockLlm.generateResponse).toHaveBeenCalledTimes(1);
  });
});
