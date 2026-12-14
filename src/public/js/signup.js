$(function () {
  $(".member-image").on("change", function () {
    const file = this.files[0];
    const $preview = $(".photo-preview");

    if (!file || !isValidImage(file)) {
      if (file) showToast("Choose a jpg, png or webp image up to 5 MB", true);
      this.value = "";
      $preview.prop("hidden", true);
      return;
    }

    $preview.attr("src", URL.createObjectURL(file)).prop("hidden", false);
  });

  $("#signup-form").on("submit", function (e) {
    if ($(".member-password").val() !== $(".confirm-password").val()) {
      e.preventDefault();
      showToast("Passwords do not match", true);
    }
  });
});
