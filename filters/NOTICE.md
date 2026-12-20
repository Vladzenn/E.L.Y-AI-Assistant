# Browser network filters

The browser embeds the unmodified [EasyList snapshot](https://easylist.to/easylist/easylist.txt) by [The EasyList authors](https://easylist.to/), version 202612200810. The list is distributed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) in accordance with the [EasyList licensing terms](https://easylist.to/pages/licence.html). The list header records its upstream commit.

The network engine uses [Brave's adblock-rust](https://github.com/brave/adblock-rust), version [0.13.10](https://crates.io/crates/adblock/0.13.10), under [MPL 2.0](https://mozilla.org/MPL/2.0/). The Rust adapter is in src/lib.rs. Cargo.lock pins the dependencies.

To update the bundled list, replace easylist.txt with a reviewed snapshot from the link above, update this notice, run cargo test --release --locked --manifest-path filters/Cargo.toml from the project root and rebuild the app.
