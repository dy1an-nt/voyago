# Coding Standards
### Naming Conventions (variables, functions, classes)
- **Be consistent with design document and use natural, easy to understand names for everything.**
- Make the program “self documenting” by choosing clear, descriptive names.
  - Use Visual Studio Code's **Format Document** before committing or pushing code.
    - `Shift + Alt + F` (Windows/Linux)
    - `Shift + Option + F` (macOS)

### File Naming and Organization
- Group files of a similar purpose in folders named in lowercase.

- **React JS Frontend**
  - PascalCase for files with React syntax (e.g. `MyComponent.jsx`)
  - camelCase for hook or utility files (e.g. `myFile.js`)
  - kebab style for CSS files (e.g. `my-file.css`)

### Code Formatting
- **Ensure naming of objects, DB tables, variables, and methods adheres to M2 Database naming.**
  - Global constants use `SCREAMING_SNAKE_CASE`
  - Database tables and columns use `snake_case`
  - Variables and functions use `camelCase`
- Language guides (do not need to follow everything, but they are good references):
  - [Google's JavaScript Guide](https://google.github.io/styleguide/jsguide.html#jsdoc-top-file-level-comments)
  - [AirBnb React/JS Guide](https://google.github.io/styleguide/jsguide.html#jsdoc-top-file-level-comments)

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