import { createRoot } from "react-dom/client";
import type { PixllerClient } from "../core/client";
import type { MountHandle, MountOptions } from "../core/types";
import { App } from "./App";
import css from "./styles.css?inline";

interface Internal extends MountOptions { overlay: boolean; onUnmount: (h: MountHandle) => void }

/** Renders the store inside a Shadow DOM so host-page CSS can neither break it nor be broken by it. */
export function mountStore(client: PixllerClient, target: Element, opts: Internal): MountHandle {
  const host = document.createElement("div");
  host.setAttribute("data-pixller-host", "");
  host.style.cssText = opts.overlay ? "position:fixed;inset:0;z-index:2147483000;display:block" : "display:block;width:100%";
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = css;
  const mountPoint = document.createElement("div");
  mountPoint.className = "px-mount";
  shadow.append(style, mountPoint);
  if (opts.overlay) target.appendChild(host); else target.replaceChildren(host);

  if (opts.theme) client.setTheme(opts.theme);
  const root = createRoot(mountPoint);
  let closed = false;
  const handle: MountHandle = {
    element: host,
    unmount() {
      if (closed) return;
      closed = true;
      root.unmount();
      host.remove();
      opts.onUnmount(handle);
      client._closed();
    },
  };
  root.render(<App client={client} overlay={opts.overlay} screen={opts.screen} onClose={() => handle.unmount()} />);
  return handle;
}
