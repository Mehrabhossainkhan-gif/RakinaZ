const statusElement = document.querySelector("#offline-status");
let offlineReady = false;
let registration = null;
let updateBanner = null;

function renderOfflineStatus() {
  if (!statusElement) return;
  statusElement.textContent = navigator.onLine
    ? offlineReady
      ? "Offline ready"
      : "Preparing offline support…"
    : "Offline mode";
}

function createUpdateBanner() {
  if (updateBanner) return updateBanner;

  const banner = document.createElement("section");
  banner.className = "update-banner";
  banner.setAttribute("role", "status");
  banner.setAttribute("aria-label", "App update available");
  banner.hidden = true;

  const message = document.createElement("p");
  message.textContent = "A new version is available.";

  const actions = document.createElement("div");
  actions.className = "update-actions";

  const updateButton = document.createElement("button");
  updateButton.type = "button";
  updateButton.textContent = "Update now";
  updateButton.addEventListener("click", () => {
    if (!registration?.waiting) return;
    updateButton.disabled = true;
    registration.waiting.postMessage("SKIP_WAITING");
  });

  const laterButton = document.createElement("button");
  laterButton.type = "button";
  laterButton.textContent = "Later";
  laterButton.addEventListener("click", () => {
    banner.hidden = true;
  });

  actions.append(updateButton, laterButton);
  banner.append(message, actions);
  document.body.append(banner);
  updateBanner = banner;
  return banner;
}

function showUpdateBanner(nextRegistration) {
  registration = nextRegistration;
  createUpdateBanner().hidden = false;
}

function watchForWaitingWorker(nextRegistration) {
  registration = nextRegistration;

  if (registration.waiting && navigator.serviceWorker.controller) {
    showUpdateBanner(registration);
  }

  const checkInstallingWorker = (worker) => {
    if (!worker) return;
    const checkForWaitingUpdate = () => {
      if (worker.state === "installed" && navigator.serviceWorker.controller) {
        showUpdateBanner(registration);
      }
    };
    worker.addEventListener("statechange", checkForWaitingUpdate);
    checkForWaitingUpdate();
  };

  registration.addEventListener("updatefound", () => checkInstallingWorker(registration.installing));
  checkInstallingWorker(registration.installing);
}

export async function initializeOfflineSupport() {
  if (!("serviceWorker" in navigator)) {
    if (statusElement) statusElement.textContent = "Offline support unavailable";
    return;
  }

  let hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener("message", (event) => {
    if (event.data?.type === "OFFLINE_READY") {
      offlineReady = true;
      renderOfflineStatus();
    }
  });
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    const hasController = Boolean(navigator.serviceWorker.controller);
    if (hadController && hasController) {
      window.location.reload();
      return;
    }
    hadController = hasController;
  });
  window.addEventListener("offline", renderOfflineStatus);
  window.addEventListener("online", renderOfflineStatus);
  renderOfflineStatus();

  try {
    const workerUrl = new URL("../sw.js", import.meta.url);
    const scopeUrl = new URL("../", import.meta.url);
    const nextRegistration = await navigator.serviceWorker.register(workerUrl, {
      scope: scopeUrl.pathname,
      type: "module",
    });
    watchForWaitingWorker(nextRegistration);

    const readyRegistration = await navigator.serviceWorker.ready;
    readyRegistration.active?.postMessage("GET_OFFLINE_STATUS");
  } catch (error) {
    if (statusElement) statusElement.textContent = "Offline support unavailable";
    console.error("Unable to register offline support.", error);
  }
}
