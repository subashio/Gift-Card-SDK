import { PixllerClient } from "./core/client";

/** Shared instance: `import PixllerGift from "@pixller/web-sdk"`. */
const PixllerGift = new PixllerClient();

export default PixllerGift;
export { PixllerGift, PixllerClient };
export { PixllerError } from "./core/errors";
export { defaultTheme, mergeTheme } from "./core/theme";
export { SDK_VERSION } from "./core/client";
export type * from "./core/types";
export type { PixllerErrorCode } from "./core/errors";
