import { HTMLContextElement, WebComponentEvents } from "./index";
import { HTMLContextElementTag } from "./html-context";

type Context = {
  value: string;
};

function createContextElement<T extends Record<string, unknown> = Context>() {
  return document.createElement(HTMLContextElementTag) as HTMLContextElement<T>;
}

describe("HTML Context Element", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  test("propagates context updates through ordinary DOM elements and nested consumers", () => {
    const parent = createContextElement();
    const middle = createContextElement();
    const child = createContextElement();
    const wrapper = document.createElement("div");
    const onContextUpdated = jest.fn();

    child.addEventListener(WebComponentEvents.ContextUpdated, onContextUpdated);
    wrapper.append(middle);
    middle.append(child);
    parent.append(wrapper);
    document.body.append(parent);
    onContextUpdated.mockClear();

    const context = { value: "shared" };
    parent.context = context;

    expect(onContextUpdated).toHaveBeenCalledTimes(1);
    expect(onContextUpdated).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { target: child, context }, bubbles: false, cancelable: false }),
    );
    expect(child.context).toBe(context);
    expect(middle.context).toBe(context);

    parent.context = undefined;

    expect(onContextUpdated).toHaveBeenCalledTimes(2);
    expect(onContextUpdated).toHaveBeenLastCalledWith(
      expect.objectContaining({ detail: { target: child, context: undefined } }),
    );
    expect(child.context).toBeUndefined();
  });

  test("inherits the current context on connection and reconnects to a new provider when moved", () => {
    const firstParent = createContextElement();
    const secondParent = createContextElement();
    const child = createContextElement();
    const onContextUpdated = jest.fn();

    firstParent.context = { value: "first" };
    secondParent.context = { value: "second" };
    child.addEventListener(WebComponentEvents.ContextUpdated, onContextUpdated);
    firstParent.append(child);
    document.body.append(firstParent, secondParent);

    expect(onContextUpdated).toHaveBeenCalledTimes(1);
    expect(onContextUpdated).toHaveBeenLastCalledWith(
      expect.objectContaining({ detail: { target: child, context: firstParent.context } }),
    );

    child.remove();
    onContextUpdated.mockClear();
    firstParent.context = { value: "updated first" };

    expect(onContextUpdated).not.toHaveBeenCalled();
    expect(child.context).toBeUndefined();

    secondParent.append(child);

    expect(onContextUpdated).toHaveBeenCalledTimes(1);
    expect(onContextUpdated).toHaveBeenLastCalledWith(
      expect.objectContaining({ detail: { target: child, context: secondParent.context } }),
    );
    expect(child.context).toBe(secondParent.context);

    firstParent.context = { value: "stale" };

    expect(onContextUpdated).toHaveBeenCalledTimes(1);

    document.body.append(child);

    expect(onContextUpdated).toHaveBeenCalledTimes(2);
    expect(onContextUpdated).toHaveBeenLastCalledWith(
      expect.objectContaining({ detail: { target: child, context: undefined } }),
    );
    expect(child.context).toBeUndefined();
  });

  test("uses the nearest context and restores inheritance when a local context is cleared", () => {
    const parent = createContextElement();
    const middle = createContextElement();
    const child = createContextElement();
    const onContextUpdated = jest.fn();
    const localContext = { value: "local" };
    const latestParentContext = { value: "latest" };

    parent.context = { value: "original" };
    child.addEventListener(WebComponentEvents.ContextUpdated, onContextUpdated);
    parent.append(middle);
    middle.append(child);
    document.body.append(parent);

    expect(child.context).toBe(parent.context);
    onContextUpdated.mockClear();

    middle.context = localContext;

    expect(child.context).toBe(localContext);
    expect(onContextUpdated).toHaveBeenCalledTimes(1);
    expect(onContextUpdated).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { target: child, context: localContext } }),
    );
    onContextUpdated.mockClear();
    parent.context = latestParentContext;

    expect(onContextUpdated).not.toHaveBeenCalled();
    expect(child.context).toBe(localContext);

    middle.context = undefined;

    expect(child.context).toBe(latestParentContext);
    expect(onContextUpdated).toHaveBeenCalledTimes(1);
    expect(onContextUpdated).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { target: child, context: latestParentContext } }),
    );
  });

  test("looks up context in a subtree before it is attached to the document", () => {
    const parent = createContextElement();
    const child = createContextElement();
    const context = { value: "detached" };
    const onContextUpdated = jest.fn();

    child.addEventListener(WebComponentEvents.ContextUpdated, onContextUpdated);
    parent.context = context;
    parent.append(child);

    expect(child.context).toBe(context);

    child.remove();
    onContextUpdated.mockClear();
    parent.context = { value: "updated detached context" };

    expect(onContextUpdated).not.toHaveBeenCalled();
    expect(child.context).toBeUndefined();
  });

  test("propagates context across a shadow root", () => {
    const parent = createContextElement();
    const host = document.createElement("div");
    const child = createContextElement();
    const onContextUpdated = jest.fn();

    child.addEventListener(WebComponentEvents.ContextUpdated, onContextUpdated);
    host.attachShadow({ mode: "open" }).append(child);
    parent.append(host);
    document.body.append(parent);
    onContextUpdated.mockClear();

    const context = { value: "shadow" };
    parent.context = context;

    expect(child.context).toBe(context);
    expect(onContextUpdated).toHaveBeenCalledTimes(1);
    expect(onContextUpdated).toHaveBeenCalledWith(expect.objectContaining({ detail: { target: child, context } }));
  });

  test("keeps propagating context after the provider clears its event listeners", () => {
    const parent = createContextElement();
    const child = createContextElement();
    const onParentContextUpdated = jest.fn();
    const onChildContextUpdated = jest.fn();

    parent.addEventListener(WebComponentEvents.ContextUpdated, onParentContextUpdated);
    child.addEventListener(WebComponentEvents.ContextUpdated, onChildContextUpdated);
    parent.append(child);
    document.body.append(parent);
    onChildContextUpdated.mockClear();

    parent.clearEventListeners();

    const context = { value: "shared" };
    parent.context = context;

    expect(onParentContextUpdated).not.toHaveBeenCalled();
    expect(onChildContextUpdated).toHaveBeenCalledTimes(1);
    expect(onChildContextUpdated).toHaveBeenCalledWith(expect.objectContaining({ detail: { target: child, context } }));
  });

  test("passes a store as a context value without subscribing to it", () => {
    const store = { subscribe: jest.fn() };
    const parent = createContextElement<{ store: typeof store }>();
    const child = createContextElement<{ store: typeof store }>();

    parent.append(child);
    document.body.append(parent);
    parent.context = { store };

    expect(child.context?.store).toBe(store);
    expect(store.subscribe).not.toHaveBeenCalled();
  });

  test("initialises once and emits connected and disconnected events on each connection", () => {
    const element = createContextElement();
    const events: string[] = [];
    const onInitialised = jest.fn((event) => events.push(event.type));
    const onConnected = jest.fn((event) => events.push(event.type));
    const onDisconnected = jest.fn((event) => events.push(event.type));

    element.addEventListener(WebComponentEvents.Initialised, onInitialised);
    element.addEventListener(WebComponentEvents.Connected, onConnected);
    element.addEventListener(WebComponentEvents.Disconnected, onDisconnected);

    expect(element.isInitialised).toBe(false);

    document.body.append(element);
    element.remove();
    document.body.append(element);
    element.remove();

    expect(element.isInitialised).toBe(true);
    expect(events).toEqual([
      WebComponentEvents.Initialised,
      WebComponentEvents.Connected,
      WebComponentEvents.Disconnected,
      WebComponentEvents.Connected,
      WebComponentEvents.Disconnected,
    ]);
    const lifecycleEvent = expect.objectContaining({
      detail: { target: element },
      bubbles: false,
      cancelable: false,
    });
    expect(onInitialised).toHaveBeenCalledWith(lifecycleEvent);
    expect(onConnected).toHaveBeenCalledWith(lifecycleEvent);
    expect(onDisconnected).toHaveBeenCalledWith(lifecycleEvent);
  });

  test("tracks observed attributes and reports additions, updates, and removals", () => {
    class AttributeContext extends HTMLContextElement<Context> {
      static get observedAttributes() {
        return ["example", "flag"];
      }
    }

    customElements.define("attribute-context", AttributeContext);

    const element = document.createElement("attribute-context") as AttributeContext;
    const onAttributeChanged = jest.fn();
    element.addEventListener(WebComponentEvents.AttributeChanged, onAttributeChanged);

    expect(element.monitoredAttributes).toEqual({ example: undefined, flag: undefined });
    element.setAttribute("example", "initial");
    document.body.append(element);

    expect(element.monitoredAttributes).toEqual({ example: "initial", flag: undefined });
    expect(onAttributeChanged).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        detail: { target: element, attributeName: "example", oldValue: null, newValue: "initial" },
      }),
    );

    element.setAttribute("example", "updated");

    expect(element.monitoredAttributes).toEqual({ example: "updated", flag: undefined });
    expect(onAttributeChanged).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        detail: { target: element, attributeName: "example", oldValue: "initial", newValue: "updated" },
      }),
    );

    element.removeAttribute("example");
    element.setAttribute("ignored", "value");

    expect(element.monitoredAttributes).toEqual({ example: undefined, flag: undefined });
    expect(onAttributeChanged).toHaveBeenCalledTimes(3);
    expect(onAttributeChanged).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        detail: { target: element, attributeName: "example", oldValue: "updated", newValue: null },
      }),
    );
  });

  test("deduplicates listeners and removes only the matching capture option", () => {
    const element = createContextElement();
    const listener = jest.fn();

    element.addEventListener(WebComponentEvents.ContextUpdated, listener);
    element.addEventListener(WebComponentEvents.ContextUpdated, listener, { capture: false });
    element.addEventListener(WebComponentEvents.ContextUpdated, listener, true);
    element.context = { value: "first" };

    expect(listener).toHaveBeenCalledTimes(2);

    element.removeEventListener(WebComponentEvents.ContextUpdated, listener, { capture: true });
    element.removeEventListener(WebComponentEvents.ContextUpdated, listener, true);
    element.context = { value: "second" };

    expect(listener).toHaveBeenCalledTimes(3);

    element.removeEventListener(WebComponentEvents.ContextUpdated, listener);
    element.context = { value: "third" };

    expect(listener).toHaveBeenCalledTimes(3);
  });

  test("clears every listener for one event or all events", () => {
    const element = createContextElement();
    const first = jest.fn();
    const second = jest.fn();
    const onClick = jest.fn();

    element.addEventListener(WebComponentEvents.ContextUpdated, first);
    element.addEventListener(WebComponentEvents.ContextUpdated, second, { capture: true });
    element.addEventListener("click", onClick);

    element.clearEventListeners(WebComponentEvents.ContextUpdated);
    element.context = { value: "first" };
    element.click();

    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
    expect(onClick).toHaveBeenCalledTimes(1);

    element.addEventListener(WebComponentEvents.ContextUpdated, first);
    element.clearEventListeners();
    element.context = { value: "second" };
    element.click();

    expect(first).not.toHaveBeenCalled();
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
