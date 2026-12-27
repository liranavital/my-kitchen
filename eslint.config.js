import babelParser from '@babel/eslint-parser';
import reactHooks from 'eslint-plugin-react-hooks';

const babel = (...plugins) => ({
  parser: babelParser,
  parserOptions: { requireConfigFile: false, babelOptions: { babelrc: false, configFile: false, parserOpts: { plugins } } },
});

/**
 * רק מה ש-TypeScript לא רואה: hook שלא נקרא תמיד באותו סדר, ואפקט ששכחו לו תלות.
 * שאר הכללים של react-hooks הם הכנה ל-React Compiler, שלא בשימוש כאן.
 * typescript-eslint עוד לא תומך ב-TypeScript 7, ולכן את הקבצים קורא Babel (DECISIONS 109).
 */
export default [
  { ignores: ['dist', 'dev-dist', 'test-results', 'playwright-report'] },
  { files: ['src/**/*.ts'], languageOptions: babel('typescript') },
  { files: ['src/**/*.tsx'], languageOptions: babel('typescript', 'jsx') },
  {
    files: ['src/**/*.{ts,tsx}'],
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    plugins: { 'react-hooks': reactHooks },
    rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'error' },
  },
];
