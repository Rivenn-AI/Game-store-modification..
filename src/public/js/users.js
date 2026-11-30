console.log("Users frontend javascript file");

$(function () {
  // POST /admin/user/edit
  $(".member-status").on("change", function () {
    saveField(this, "/admin/user/edit", {
      _id: this.dataset.id,
      memberStatus: this.value,
    });
  });
});
