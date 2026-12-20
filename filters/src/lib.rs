use adblock::{request::Request, Engine};
use std::ffi::{c_char, CStr};

#[no_mangle]
pub extern "C" fn create_filter() -> *mut Engine {
    std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
        let rules = include_str!("../easylist.txt");
        Box::into_raw(Box::new(Engine::new_with_filter_set({
            let mut set = adblock::lists::FilterSet::new(false);
            set.add_filter_list(rules.to_owned(), Default::default());
            set
        })))
    }))
    .unwrap_or(std::ptr::null_mut())
}

// The host supplies valid NUL-terminated UTF-8 strings and owns one engine
// for the process lifetime. All requests run on its single UI thread.
#[no_mangle]
pub unsafe extern "C" fn block_request(
    engine: *const Engine,
    url: *const c_char,
    source: *const c_char,
    kind: *const c_char,
    method: *const c_char,
) -> i32 {
    std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
        let text = |p| CStr::from_ptr(p).to_str().unwrap_or("");
        Request::new(text(url), text(source), text(kind), text(method))
            .map(|r| (*engine).check_network_request(&r).should_block() as i32)
            .unwrap_or(0)
    }))
    .unwrap_or(0)
}

#[test]
fn filters_only_ads() {
    let engine = create_filter();
    assert!(!engine.is_null());
    for (url, expected) in [
        (c"https://securepubads.g.doubleclick.net/gampad/ads", 1),
        (c"https://example.com/main.js", 0),
    ] {
        assert_eq!(
            unsafe {
                block_request(
                    engine,
                    url.as_ptr(),
                    c"https://example.com/".as_ptr(),
                    c"script".as_ptr(),
                    c"GET".as_ptr(),
                )
            },
            expected
        );
    }
    unsafe {
        drop(Box::from_raw(engine));
    }
}
