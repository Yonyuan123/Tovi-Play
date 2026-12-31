## Summary

Briefly describe what this PR changes and why.

## Checklist

- [ ] Watch client changes (`watch-app/`) are strictly ES5-compatible and pass `node tools/build_rpk.cjs` + `node tools/check_rpk.cjs`.
- [ ] Web frontend changes (`server/web/`) pass `node --check` and keep V2 free of native browser controls.
- [ ] Backend changes (`server/`) pass `python -m py_compile` and keep all secrets/URLs configurable via environment variables.
- [ ] No private keys, tokens, user data, or hardcoded production secrets are included.
