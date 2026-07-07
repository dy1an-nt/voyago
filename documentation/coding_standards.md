### Coding Standards

- **Follow consistent formatting and naming conventions**
  - Maintain consistent formatting across the frontend, backend, and database.
  - Use Visual Studio Code's **Format Document** before committing or pushing code.
  - `Shift + Alt + F` (Windows/Linux)
  - `Shift + Option + F` (macOS)

- **Follow project naming conventions**
  - Keeps the codebase consistent and easier to maintain.
  - Global constants use `SCREAMING_SNAKE_CASE`
  - Database tables and columns use `snake_case`
  - Variables and functions use `camelCase`
  - Frontend components use `PascalCase`
  - API route files use `kebab-case`

- **Remove unnecessary code before committing**
  - Avoid unused variables, unnecessary `console.log()` statements, duplicate logic, and commented-out code.
  - Keeps the codebase clean and easier to review.

- **Write meaningful code comments**
  - Use **What + Why** comments to explain complex logic instead of obvious code.
  - Examples include:
    - Trip lifecycle updates
    - Budget calculations
    - Complex database queries
    - Authentication and authorization logic
  - Helps future developers understand implementation decisions.

- **Keep code modular and reusable**
  - Extract shared logic into reusable functions, utilities, or components.
  - Avoid duplicating code across multiple files.

- **Use descriptive names**
  - Variables, functions, and files should clearly describe their purpose.
  - Avoid unclear abbreviations unless they are commonly understood within the project.

- **Run and verify code before pushing**
  - Ensure the application builds successfully.
  - Verify that your changes work as expected.
  - Resolve formatting errors before pushing.