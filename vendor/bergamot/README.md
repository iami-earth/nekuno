# The translator

`engine.js` is the unchanged JavaScript part of `@browsermt/bergamot-translator` 0.4.9 (Mozilla Public License 2.0, see LICENSE).
Source: https://github.com/browsermt/bergamot-translator

Its WebAssembly part and the language models are not in this repository. A phone fetches them once from `https://nek.uno/words/`
when somebody taps "Translate", checks each file against the fingerprint in `src/models.json`, and keeps them.
The models are the ones Firefox uses for its private translations, made by Mozilla and the Bergamot project
(https://github.com/mozilla/firefox-translations-models), also under the Mozilla Public License 2.0.

What is translated never leaves the phone. The website only sees that somebody fetched a model.
