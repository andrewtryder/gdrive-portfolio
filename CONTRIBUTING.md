# Contributing to gdrive-portfolio

We welcome contributions to `gdrive-portfolio`! Whether you're reporting a bug, proposing a new feature, or submitting a pull request, your help is appreciated.

## Development Workflow

1. Fork the repository and create your branch from `main`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up the local environment (configured with `.dev.vars` and `.env` files).
4. Run tests to ensure everything is working:
   ```bash
   npm test
   ```
5. Implement your feature or fix.
6. Verify code compiles and adheres to linting standards:
   ```bash
   npm run typecheck
   npm run lint
   npm run admin:build
   ```
7. Commit your changes with descriptive commit messages and submit a Pull Request.

## Code Style

- We use Prettier for code formatting. Run `npm run format` to automatically format your code.
- We use ESLint for static code analysis. Run `npm run lint` to check for style errors.
