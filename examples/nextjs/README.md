# XYZ Fintech: Next.js (App Router)

`npm i @pixller/web-sdk`. Put the two files in `app/store/`. Set `PIXLLER_API`, `PIXLLER_SERVER_KEY` (server only) and `NEXT_PUBLIC_PIXLLER_API`.
Pages Router works the same way: import `PixllerStore` and render it; it needs no `dynamic(..., { ssr: false })`.
