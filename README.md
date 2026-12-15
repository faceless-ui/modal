[![NPM](https://img.shields.io/npm/v/@faceless-ui/modal)](https://www.npmjs.com/@faceless-ui/modal)
![Bundle Size](https://img.shields.io/bundlephobia/minzip/@faceless-ui/modal?label=zipped)

# React Modal

Read the full documentation [here](https://facelessui.com/docs/modal).

## Installation

```bash
$ npm i @faceless-ui/modal
$ # or
$ yarn add @faceless-ui/modal
$ # or
$ pnpm add @faceless-ui/modal
```

## Escape dismissal

Modals close on Escape by default. Set `closeOnEsc` to `false` to keep a modal open:

```tsx
<Modal slug="confirm-delete" closeOnEsc={false}>
  {/* Modal content and an explicit close or cancel control. */}
</Modal>
```

When the latest open modal has `closeOnEsc={false}`, Escape leaves the entire stack
open and keeps its focus trap active. Other dismissal methods continue to work.
The same option is available on components wrapped with `asModal`.

## Development

To develop this module locally, spin up the [demo app](./demo/App.demo.js):

```bash
$ git clone git@github.com:faceless-ui/modal.git
$ yarn
$ yarn dev
$ open http://localhost:3000
```

## Testing

Browser tests use Playwright and run against the existing demo app in Chromium:

```bash
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm test
```

Run `pnpm test:typecheck` and `pnpm lint:tests` to check the test code.
To inspect a failure, run `pnpm exec playwright show-report`.

## License

[MIT](https://github.com/faceless-ui/modal/blob/master/LICENSE) Copyright (c) Faceless UI
