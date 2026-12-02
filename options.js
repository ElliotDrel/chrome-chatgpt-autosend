"use strict";

const input = document.querySelector("#search-url");
const raycastInput = document.querySelector("#raycast-url");
const copyButton = document.querySelector("#copy");
const raycastCopyButton = document.querySelector("#copy-raycast");
const status = document.querySelector("#status");

chrome.runtime.sendMessage({ type: "autosend-get-setup" })
  .then((reply) => {
    if (typeof reply?.url !== "string" || typeof reply?.raycastUrl !== "string") {
      throw new Error(reply?.error || "No setup URLs received");
    }
    input.value = reply.url;
    raycastInput.value = reply.raycastUrl;
    copyButton.disabled = false;
    raycastCopyButton.disabled = false;
    status.textContent = "Copy the appropriate URL into Raycast or your browser's site search.";
  })
  .catch(() => {
    input.value = "";
    raycastInput.value = "";
    status.textContent = "Setup could not be loaded. Reload this page to try again.";
  });

function copyUrl(button, field, destination) {
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(field.value);
      status.textContent = `Copied! Paste this URL into ${destination}.`;
    } catch (_) {
      field.focus();
      field.select();
      status.textContent = `Select and copy the highlighted URL, then paste it into ${destination}.`;
    }
  });
}

copyUrl(copyButton, input, "your site-search shortcut");
copyUrl(raycastCopyButton, raycastInput, "your Raycast Quicklink");
