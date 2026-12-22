import { IHTMLContextElement } from "./types";

export enum WebComponentEvents {
  Initialised = "webcomponentinitialised",
  Connected = "webcomponentconnected",
  Disconnected = "webcomponentdisconnected",
  AttributeChanged = "webcomponentattributechanged",
  ContextUpdated = "webcomponentcontextupdated",
}

export type WebComponentEventPayload<Context extends Record<string, unknown> = Record<string, unknown>> = {
  target: IHTMLContextElement<Context>;
};

export type WebComponentAttributeChangedEventPayload<
  Context extends Record<string, unknown> = Record<string, unknown>,
> = WebComponentEventPayload<Context> & {
  attributeName: string;
  oldValue: string | null;
  newValue: string | null;
};

export type WebComponentContextUpdatedEventPayload<
  Context extends Record<string, unknown> = Record<string, unknown>,
> = WebComponentEventPayload<Context> & {
  context: Context | undefined;
};

export type WebComponentEventMap<Context extends Record<string, unknown> = Record<string, unknown>> = {
  [WebComponentEvents.Initialised]: CustomEvent<WebComponentEventPayload<Context>>;
  [WebComponentEvents.Connected]: CustomEvent<WebComponentEventPayload<Context>>;
  [WebComponentEvents.Disconnected]: CustomEvent<WebComponentEventPayload<Context>>;
  [WebComponentEvents.AttributeChanged]: CustomEvent<WebComponentAttributeChangedEventPayload<Context>>;
  [WebComponentEvents.ContextUpdated]: CustomEvent<WebComponentContextUpdatedEventPayload<Context>>;
};

export type WebComponentEvent = keyof HTMLElementEventMap | WebComponentEvents;

export type WebComponentEventOf<
  Event extends WebComponentEvent,
  Context extends Record<string, unknown> = Record<string, unknown>,
> = Event extends keyof HTMLElementEventMap
  ? HTMLElementEventMap[Event]
  : Event extends WebComponentEvents
    ? WebComponentEventMap<Context>[Event]
    : Event;
