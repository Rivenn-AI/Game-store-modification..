const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
let toastTimer;

function isValidImage(file) {
  return IMAGE_TYPES.includes(file.type) && file.size <= MAX_IMAGE_SIZE;
}

function showToast(text, isError = false) {
  clearTimeout(toastTimer);
  $("#toast").text(text).toggleClass("is-error", isError).addClass("is-open");
  toastTimer = setTimeout(() => $("#toast").removeClass("is-open"), 3000);
}

async function saveField(element, url, body) {
  const $el = $(element);
  $el.prop("disabled", true);

  try {
    const response = await axios.post(url, body);

    if (!response.data.data) {
      alert("Your session has ended. Please log in again.");
      window.location.replace("/admin/login");
      return;
    }

    $el.attr("data-saved", $el.val());
    showToast("Saved");
  } catch (err) {
    console.log("Error, saveField:", err);
    $el.val($el.attr("data-saved"));
    const reason = err.response?.data?.message ?? "Server is not responding";
    showToast(`Not saved: ${reason}`, true);
  } finally {
    $el.prop("disabled", false);
    if ($el.hasClass("status")) $el.attr("data-status", $el.val());
  }
}
