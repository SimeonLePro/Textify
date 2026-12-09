
chrome.runtime.onMessage.addListener((message) => {
    if (message.type !== "TEXTIFY_ACTION") return;

    window.dispatchEvent(new CustomEvent("textify:action", {
        detail: {
            action: message.action,
            text: message.text
        }
    }));
});
