console.log("Products frontend javascript file");

$(function () {
  // Formani ochish va yopish
  $("#open-form").on("click", () => $("#product-form").slideToggle(250));
  $("#close-form").on("click", () => {
    $("#product-form")[0].reset();
    $("#image-preview").empty();
    $("#product-form").slideUp(150);
  });

  // Rasmlarni tekshirish va ko'rsatish (backend ko'pi bilan 5 ta qabul qiladi)
  $("#product-images").on("change", function () {
    const files = [...this.files];
    $("#image-preview").empty();

    if (files.length > 5) {
      this.value = "";
      showToast("Choose up to 5 images", true);
      return;
    }
    if (files.some((file) => !IMAGE_TYPES.includes(file.type))) {
      this.value = "";
      showToast("Choose only jpg, png or webp images", true);
      return;
    }

    files.forEach((file) => {
      $("<img>")
        .attr({ src: URL.createObjectURL(file), alt: file.name })
        .appendTo("#image-preview");
    });
  });

  // POST /admin/product/:id (narx, qoldiq yoki status)
  $(".product-edit").on("change", function () {
    const { id, field } = this.dataset;

    if (
      this.type === "number" &&
      (this.value === "" || !this.checkValidity())
    ) {
      this.value = this.dataset.saved;
      showToast("Enter a valid number, 0 or higher", true);
      return;
    }

    const value = this.type === "number" ? Number(this.value) : this.value;
    saveField(this, `/admin/product/${id}`, { [field]: value });
  });

  // Qidiruv va filter
  function filterRows() {
    const text = $("#search").val().trim().toLowerCase();
    const collection = $("#filter-collection").val();
    const $rows = $(".product-row");
    let visible = 0;

    $rows.each(function () {
      const isMatch =
        this.dataset.name.includes(text) &&
        (!collection || this.dataset.collection === collection);
      $(this).prop("hidden", !isMatch);
      if (isMatch) visible++;
    });

    if ($rows.length) $("#empty").prop("hidden", visible > 0);
  }

  $("#search").on("input", filterRows);
  $("#filter-collection").on("change", filterRows);
});
