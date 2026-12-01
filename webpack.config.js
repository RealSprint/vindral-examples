const fs = require("fs")
const path = require("path")
const HtmlWebpackPlugin = require("html-webpack-plugin")
const CopyPlugin = require("copy-webpack-plugin")

const pages = [
  "basic",
  "player",
  "player-ima",
  "embed",
  "embed-responsive",
  "audio-only",
  "custom-player",
  "custom-player-core",
  "cast-standalone",
  "statistics-monitor",
  "webrtc-ingest-basic",
  "webrtc-ingest-sources",
  "webrtc-ingest-embed",
  "webrtc-ingest-screen-sharing",
  "publisher-sources",
  "react",
]

const noBuildPages = ["vanilla-js-umd", "vanilla-js-player-esm"]

module.exports = (env, argv) => ({
  module: {
    rules: [
      {
        test: /\.jsx$/i,
        exclude: /node_modules/,
        use: {
          loader: "babel-loader",
          options: {
            presets: [
              // Babel picks dev mode from NODE_ENV, which webpack doesn't set; follow --mode instead
              ["@babel/preset-react", { runtime: "automatic", development: argv.mode === "development" }],
            ],
          },
        },
      },
      {
        test: /\.css$/i,
        use: ["style-loader", "css-loader"],
      },
    ],
  },
  entry: pages.reduce(
    (acc, page) => ({
      ...acc,
      // Pages may use index.jsx (e.g. the React example) instead of index.js
      [page]: fs.existsSync(`./${page}/index.jsx`) ? `./${page}/index.jsx` : `./${page}/index.js`,
    }),
    {},
  ),
  output: {
    path: path.resolve(__dirname, "docs"),
    filename: "[name].[contenthash].bundle.js",
    // Remove bundles from previous builds so stale hashed files don't pile up in docs/
    clean: true,
  },
  resolve: {
    extensions: [".js", ".jsx"],
  },
  target: "web",
  plugins: [
    // Static files (favicon etc.) served from the site root
    new CopyPlugin({ patterns: [{ from: "public" }] }),
    new HtmlWebpackPlugin({
      filename: "index.html",
      template: "index.html",
      chunks: [],
    }),
    ...pages.map(
      (page) =>
        new HtmlWebpackPlugin({
          filename: `${page}/index.html`,
          template: `${page}/index.html`,
          chunks: [page],
        }),
    ),
    ...pages.map(
      (page) =>
        new CopyPlugin({
          patterns: [
            {
              from: `${page}/index.css`,
              to: `${page}/index.css`,
              noErrorOnMissing: true,
            },
          ],
        }),
    ),
    ...noBuildPages.map(
      (page) =>
        new CopyPlugin({
          patterns: [
            {
              from: `${page}`,
              to: `${page}`,
              noErrorOnMissing: true,
              // Published as written: these pages are examples without a build step
              info: { minimized: true },
            },
          ],
        }),
    ),
  ],
})
