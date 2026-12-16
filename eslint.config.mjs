import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/dist/**",
      "**/coverage/**",
      "**/.turbo/**",
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["apps/mobile/**/*.tsx"],
    rules: {
      // A scroll container without this prop swallows the first tap while
      // the keyboard is open: it only closes the keyboard and the master has
      // to tap Save again. React Native routes taps through React parents,
      // so even a modal rendered inside a page ScrollView is affected
      // (pilot feedback 16.12).
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "JSXOpeningElement[name.name=/^(ScrollView|SectionList|FlatList)$/]:not(:has(JSXAttribute[name.name='keyboardShouldPersistTaps']))",
          message:
            'Add keyboardShouldPersistTaps="handled" so buttons work on the first tap while the keyboard is open.',
        },
      ],
    },
  },
);
