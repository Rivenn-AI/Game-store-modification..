console.log("Products frontend javascript file");

$(function () {
  // Formani ochish va yopish
  $("#open-form").on("click", () => $("#product-form").slideToggle(250));
  $("#close-form").on("click", () => {
    $("#product-form")[0].reset();
    selectedImages = [];
    renderImages();
    $("#product-form").slideUp(150);
  });

  /**
   * Rasmlar (backend ko'pi bilan 5 ta qabul qiladi).
   * Brauzer har safar fayl tanlaganda oldingi tanlovni o'chirib yuboradi,
   * shuning uchun tanlangan rasmlarni o'zimiz yig'ib boramiz va
   * DataTransfer orqali input'ga qayta yozamiz — forma hammasini yuboradi.
   */
  const MAX_IMAGES = 5;
  const imageInput = document.getElementById("product-images");
  let selectedImages = [];

  function syncInput() {
    const transfer = new DataTransfer();
    selectedImages.forEach((file) => transfer.items.add(file));
    imageInput.files = transfer.files;
  }

  function renderImages() {
    const $preview = $("#image-preview").empty();
    selectedImages.forEach((file, index) => {
      const $item = $("<div>").addClass("preview-item");
      $("<img>")
        .attr({ src: URL.createObjectURL(file), alt: file.name })
        .appendTo($item);
      if (index === 0) $("<span>").addClass("preview-main").text("Main").appendTo($item);
      $("<button>")
        .attr({ type: "button", "aria-label": "Remove image" })
        .addClass("preview-remove")
        .text("×")
        .on("click", () => {
          selectedImages.splice(index, 1);
          syncInput();
          renderImages();
        })
        .appendTo($item);
      $item.appendTo($preview);
    });
    $("#image-count").text(`${selectedImages.length} / ${MAX_IMAGES}`);
  }

  $("#product-images").on("change", function () {
    // bir xil rasm ikki marta qo'shilmasin (nomi, hajmi va sanasi bo'yicha)
    const key = (file) => `${file.name}-${file.size}-${file.lastModified}`;
    const taken = selectedImages.map(key);
    const files = [...this.files].filter((file) => !taken.includes(key(file)));

    if (files.some((file) => !IMAGE_TYPES.includes(file.type))) {
      showToast("Choose only jpg, png or webp images", true);
    }
    const valid = files.filter((file) => IMAGE_TYPES.includes(file.type));
    const room = MAX_IMAGES - selectedImages.length;
    if (valid.length > room) {
      showToast(`Up to ${MAX_IMAGES} images, extra ones were skipped`, true);
    }

    selectedImages = selectedImages.concat(valid.slice(0, Math.max(room, 0)));
    syncInput();
    renderImages();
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
