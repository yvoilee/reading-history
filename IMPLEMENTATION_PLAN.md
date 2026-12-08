## Stage 1: Baseline the published site
**Goal**: Record the working build, public paths, and assets.
**Success Criteria**: Preserve a byte-for-byte comparison target.
**Tests**: Run all tests and snapshot docs/.
**Status**: Complete

## Stage 2: Organize source and update tooling
**Goal**: Separate books and volume manuscripts from the website source.
**Success Criteria**: Clean builds resolve the relocated inputs, contributor links, and assets.
**Tests**: Verify links and compare every generated file with the baseline.
**Status**: In Progress

## Stage 3: Verify remote repository and deployment
**Goal**: Publish the organized tree to GitHub.
**Success Criteria**: The remote tree shows the new directories and the public edition is reachable.
**Tests**: Check GitHub Actions and representative public URLs.
**Status**: Not Started
