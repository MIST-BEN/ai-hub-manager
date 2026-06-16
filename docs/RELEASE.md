# Release Guide

AI Hub Manager uses GitHub Actions to build Windows release artifacts when a version tag is pushed.

## Publish a new version

1. Update `version` in `package.json`.
2. Install and verify locally:

   ```bash
   npm install
   npm run build
   npm run dist:win
   ```

3. Commit the release changes:

   ```bash
   git add .
   git commit -m "chore: release v0.1.0"
   ```

4. Create and push the tag:

   ```bash
   git tag v0.1.0
   git push origin main --tags
   ```

5. Wait for GitHub Actions to create the GitHub Release and upload the Windows artifacts.

## Expected artifacts

- `AI Hub Manager Setup <version>.exe`
- `AI Hub Manager Portable <version>.exe`
- `AI Hub Manager-<version>-win-x64.zip`
