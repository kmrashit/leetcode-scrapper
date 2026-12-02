import { z } from 'zod';
import { ICodeLang } from './leetcode.interface';

export const ExplainValidation = z.object({
  url: z.string().trim().min(1, 'LeetCode problem URL is required'),
  codelang: z.nativeEnum(ICodeLang).default(ICodeLang.PYTHON),
});

export const SearchValidation = z.object({
  searchKey: z.string().trim().min(1, 'Search key is required'),
});
