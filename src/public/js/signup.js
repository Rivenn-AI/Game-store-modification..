console.log("Signup frontend javascript file");

$(function () {
  // Tanlangan rasmni tekshirish va ko'rsatish
  $(".member-image").on("change", function () {
    const file = this.files[0];
    const $preview = $(".photo-preview");

    if (!file || !IMAGE_TYPES.includes(file.type)) {
      if (file) showToast("Choose a jpg, png or webp image", true);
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
