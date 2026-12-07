import PixllerGift, { PixllerClient, PixllerError, defaultTheme } from "./index";

declare global { interface Window { PixllerGift: typeof PixllerGift; PixllerClient: typeof PixllerClient; PixllerError: typeof PixllerError; PixllerDefaultTheme: typeof defaultTheme } }
if (typeof window !== "undefined") {
  window.PixllerGift = PixllerGift;
  window.PixllerClient = PixllerClient;
  window.PixllerError = PixllerError;
  window.PixllerDefaultTheme = defaultTheme;
}
export { PixllerGift };
