fn main() {
    // Icons are embedded at compile time (window/taskbar icon); rebuild when they change.
    println!("cargo:rerun-if-changed=icons");
    tauri_build::build()
}
