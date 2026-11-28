## Summary

Describe what changed and why. Reference any related issue number (e.g., `Fixes #123`).

## Type of Change

- [ ] Bug fix (non-breaking change addressing an issue)
- [ ] New feature (non-breaking change adding functionality)
- [ ] Breaking change (fix or feature causing existing API or data behavior to change)
- [ ] Security hardening / dependency update
- [ ] Documentation update

## Verification Checklist

- [ ] `cd Gov/backend && npm run check && node test.js && npm test` passes locally
- [ ] `cd Gov/frontend && CI=true npm test -- --watchAll=false && npm run build` passes cleanly
- [ ] `python -m py_compile Gov/backend/*.py` passes (if Python files were changed)
- [ ] Added or updated unit/integration tests covering the change
- [ ] No hardcoded secrets, API keys, raw credentials, or `.env` files committed
- [ ] Updated relevant documentation (`README.md`, `CHANGELOG.md`, `docs/*`) if APIs, configuration, or behavior changed
