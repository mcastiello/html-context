import {
  EventListener,
  IHTMLContextElement,
  StoredListener,
  WebComponentAttributeChangedEventPayload,
  WebComponentContextUpdatedEventPayload,
  WebComponentEvent,
  WebComponentEventPayload,
  WebComponentEvents,
} from "./types";

export const HTMLContextElementTag: string = "html-context";

export class HTMLContextElement<Context extends Record<string, unknown> = Record<string, unknown>>
  extends HTMLElement
  implements IHTMLContextElement<Context> {
  #internalContext: Context | undefined;
  #contextParent: HTMLContextElement<Context> | undefined;
  #lastContextWasDefined = false;
  #initialised = false;
  #monitoredAttributes: Record<string, string | undefined> = {};

  #eventMap: Partial<{
    [Event in WebComponentEvent]: StoredListener<Event, Context>[];
  }> = {};

  static get observedAttributes(): string[] {
    return [];
  }

  constructor() {
    super();
    const attributes: string[] = this.constructor["observedAttributes" as keyof typeof this.constructor];
    attributes?.forEach((attribute) => {
      this.#monitoredAttributes[attribute] = undefined;
    });
  }

  get isInitialised() {
    return this.#initialised;
  }

  get monitoredAttributes() {
    return this.#monitoredAttributes;
  }

  connectedCallback() {
    if (!this.#initialised) {
      this.#initialised = true;

      this.dispatchEvent(
        new CustomEvent<WebComponentEventPayload<Context>>(WebComponentEvents.Initialised, {
          detail: {
            target: this,
          },
          bubbles: false,
          cancelable: false,
        }),
      );
    }
    this.dispatchEvent(
      new CustomEvent<WebComponentEventPayload<Context>>(WebComponentEvents.Connected, {
        detail: {
          target: this,
        },
        bubbles: false,
        cancelable: false,
      }),
    );

    Object.keys(this.#monitoredAttributes).forEach((attribute) => {
      this.#monitoredAttributes[attribute] = this.getAttribute(attribute) || undefined;
    });

    const context = this.context;
    if (this.#internalContext === undefined && (context !== undefined || this.#lastContextWasDefined)) {
      this.#notifyContextUpdate(context);
    }
  }

  disconnectedCallback() {
    this.dispatchEvent(
      new CustomEvent<WebComponentEventPayload<Context>>(WebComponentEvents.Disconnected, {
        detail: {
          target: this,
        },
        bubbles: false,
        cancelable: false,
      }),
    );
    this.#disconnectFromContext();
  }

  attributeChangedCallback(attributeName: string, oldValue: string | null, newValue: string | null) {
    this.dispatchEvent(
      new CustomEvent<WebComponentAttributeChangedEventPayload<Context>>(WebComponentEvents.AttributeChanged, {
        detail: {
          target: this,
          attributeName,
          oldValue,
          newValue,
        },
        bubbles: false,
        cancelable: false,
      }),
    );

    this.#monitoredAttributes[attributeName] = newValue || undefined;
  }

  #onExternalContextUpdate = (event: Event) => {
    const context = this.context;
    if (event.currentTarget === this.#contextParent) {
      this.#notifyContextUpdate(context);
    }
  };

  protected get parentContext(): Context | undefined {
    const container = this.contextContainer;
    if (this.#internalContext === undefined && container !== this.#contextParent) {
      this.#disconnectFromContext();
      this.#contextParent = container;
      if (container) {
        // Keep context subscriptions separate from listeners managed by clearEventListeners.
        super.addEventListener.call(container, WebComponentEvents.ContextUpdated, this.#onExternalContextUpdate);
      }
    }
    return container?.context;
  }

  #disconnectFromContext() {
    if (this.#contextParent) {
      super.removeEventListener.call(
        this.#contextParent,
        WebComponentEvents.ContextUpdated,
        this.#onExternalContextUpdate,
      );
      this.#contextParent = undefined;
    }
  }

  protected get contextContainer(): HTMLContextElement<Context> | undefined {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    let container: Element | null | undefined = this;
    do {
      container = container instanceof ShadowRoot ? container.host : (container?.parentNode as Element);
    } while (container && !(container instanceof HTMLContextElement) && container.tagName?.toLowerCase() !== "body");
    return container instanceof HTMLContextElement ? container : undefined;
  }

  get context() {
    return this.#internalContext ?? this.parentContext;
  }

  set context(value) {
    if (value) {
      this.#disconnectFromContext();
    }
    this.#internalContext = value;

    this.#notifyContextUpdate(this.context);
  }

  #notifyContextUpdate(context: Context | undefined) {
    this.#lastContextWasDefined = context !== undefined;
    this.dispatchEvent(
      new CustomEvent<WebComponentContextUpdatedEventPayload<Context>>(WebComponentEvents.ContextUpdated, {
        detail: {
          target: this,
          context,
        },
        bubbles: false,
        cancelable: false,
      }),
    );
  }

  addEventListener<Event extends WebComponentEvent>(
    type: Event,
    listener: EventListener<Event, Context>,
    options?: boolean | AddEventListenerOptions,
  ) {
    const useCapture = typeof options === "boolean" ? options : !!options?.capture;
    const index = this.#eventMap[type]?.findIndex(
      (eventListener) => eventListener.listener === listener && eventListener.useCapture === useCapture,
    );
    if (index === undefined || index < 0) {
      if (!this.#eventMap[type]) {
        this.#eventMap[type] = [];
      }
      this.#eventMap[type]?.push({ listener, useCapture });
      super.addEventListener(type as string, listener as EventListenerOrEventListenerObject, options);
    }
  }

  removeEventListener<Event extends WebComponentEvent>(
    type: Event,
    listener: EventListener<Event, Context>,
    options?: boolean | EventListenerOptions,
  ) {
    const useCapture = typeof options === "boolean" ? options : !!options?.capture;
    const index = this.#eventMap[type]?.findIndex(
      (eventListener) => eventListener.listener === listener && eventListener.useCapture === useCapture,
    );
    if (index !== undefined && index >= 0) {
      this.#eventMap[type]?.splice(index, 1);
      super.removeEventListener(type as string, listener as EventListenerOrEventListenerObject, options);
    }
  }

  clearEventListeners<Event extends WebComponentEvent>(type?: Event) {
    if (type) {
      const list: StoredListener<Event, Context>[] | undefined = this.#eventMap[type];
      list?.slice().forEach(({ listener, useCapture }) => this.removeEventListener(type, listener, useCapture));

      delete this.#eventMap[type];
    } else {
      const types = Object.keys(this.#eventMap) as WebComponentEvent[];
      types.forEach((eventType) => this.clearEventListeners(eventType));
    }
  }
}
