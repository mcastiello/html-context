import { WebComponentEvent, WebComponentEventOf } from "./events";

export type EventListener<
  Event extends WebComponentEvent,
  Context extends Record<string, unknown> = Record<string, unknown>,
> = (this: IHTMLContextElement<Context>, event: WebComponentEventOf<Event, Context>) => unknown;

export type StoredListener<
  Event extends WebComponentEvent,
  Context extends Record<string, unknown> = Record<string, unknown>,
> = { listener: EventListener<Event, Context>; useCapture: boolean };

export interface IHTMLContextElement<Context extends Record<string, unknown> = Record<string, unknown>>
  extends HTMLElement {
  context: Context | undefined;
  monitoredAttributes: Record<string, string | undefined>;
  readonly isInitialised: boolean;
  addEventListener<Event extends WebComponentEvent>(
    type: Event,
    listener: EventListener<Event, Context>,
    options?: boolean | AddEventListenerOptions,
  ): void;
  removeEventListener<Event extends WebComponentEvent>(
    type: Event,
    listener: EventListener<Event, Context>,
    options?: boolean | EventListenerOptions,
  ): void;
  clearEventListeners<Event extends WebComponentEvent>(type?: Event): void;
}
