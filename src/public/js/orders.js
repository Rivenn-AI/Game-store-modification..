console.log("Orders frontend javascript file");

$(function () {
  // POST /admin/order/ship
  $(".ship-btn").on("click", async function () {
    const $btn = $(this);
    $btn.prop("disabled", true);

    try {
      const response = await axios.post("/admin/order/ship", {
        orderId: this.dataset.id,
      });

      // Session tugagan bo'lsa verifyAdmin JSON emas, HTML qaytaradi
      if (!response.data.data) {
        alert("Your session has ended. Please log in again.");
        window.location.replace("/admin/login");
        return;
      }

      $btn
        .siblings(".order-status")
        .attr("data-status", "SHIPPED")
        .text("SHIPPED");
      $btn.remove();
      showToast("Shipped. The customer has been notified.");
    } catch (err) {
      console.log("Error, shipOrder:", err);
      $btn.prop("disabled", false);
      const reason = err.response?.data?.message ?? "Server is not responding";
      showToast(`Not shipped: ${reason}`, true);
    }
  });
});
