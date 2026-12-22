# HTML Context
An HTML WebComponent capable of propagating a context across the DOM tree.

### Install
`pnpm add @mcastiello/html-context`

`npm install @mcastiello/html-context`

## Propagate context
An `<html-context>` element shares its context with descendant context elements. Listen for `ContextUpdated` to respond when the effective context changes.

```ts
import { HTMLContextElement, WebComponentEvents } from "@mcastiello/html-context";

type Context = {
  value: string;
};

class ContextComponent extends HTMLContextElement<Context> {
  constructor() {
    super();
    this.addEventListener(WebComponentEvents.ContextUpdated, ({ detail }) => {
      this.textContent = detail.context?.value ?? "";
    });
  }
}
customElements.define("ctx-component", ContextComponent);
```

Assign context to the ancestor and the descendant will receive it.

```ts
document.body.innerHTML = `
  <html-context>
    <div>
      <ctx-component></ctx-component>
    </div>
  </html-context>
`;

const container = document.querySelector<HTMLContextElement<Context>>("html-context")!;
container.context = { value: "Hello from context" };
```

A context value can include a store. Consumers can use their store's API to subscribe to state changes.

## Development

Use Node.js 24 and the pnpm version pinned in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm run quality:check
pnpm test
pnpm run build
```

Run `pnpm run quality:fix` to apply ESLint's formatting fixes.
