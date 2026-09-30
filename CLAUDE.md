**Note**: This project uses task management stored in `task management system`. Use the issues-tracker skill for managing issues. See AGENTS.md for workflow details.

# Tooling

- Never use Chrome directly. Instead, use the Playwright MCP for testing
- Use agents for specific tasks where defined and available
- Never run npm lint
- Never run `npx expo start --clear`. Instead, assume the expo server is running or prompt the user to restart it.
- Never add `--web` to expo start commands
- Always scroll the full page to look for visual errors.
- Always use full-page screenshots so you don't have to scroll
- You have access to `ast-grep` for semantic code search. Always use this for both search AND replace functions, in preference to reading files and/or searching them for mere strings.

## Phone Control with scrcpy-mcp

The `../scrcpy-mcp` tool provides Android device control functionality. Usage:

```bash
uv run --directory /Users/ahmad/projects/medmesh/scrcpy-mcp -m scrcpy_mcp --help
```

Run the help command to see all available options for device control, screenshots, taps, swipes, text input, and key events.
- Never run `npx expo start`: Assume the server is already running, and if it isn't, prompt the user to run in themselves.

# Development Guidelines

- A key goal of this project is simplicity. Always prefer:
    - Removing code to adding it (especially on net)
    - Simple solutions to complex ones
    - Less abstraction to more
    - Being closer to the machine
    - DRY over WET
    - Technological primitives to prebuilt solutions
    - First-principles thought to established patterns
