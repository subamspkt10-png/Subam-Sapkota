/**
Name: Subam Sapkota
Student Id:3182593
Final Project
 */
document.addEventListener("DOMContentLoaded", () => {
//selecting inventory stock update forms
    const forms = document.querySelectorAll(".stock-form");

    forms.forEach(form => {

        form.addEventListener("submit", async event => {

            event.preventDefault();

            const button = form.querySelector("button");
            const input = form.querySelector("input");

            button.disabled = true;
            button.textContent = "Updating...";
            try {
//sending AJAX request to update inventory
                const response = await fetch(form.action, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Accept": "application/json"
                    },
                    body: JSON.stringify({
                        currentStock: input.value
                    })
                });

                if (response.redirected) {
                    window.location.href = response.url;
                    return;
                }

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.error || "Update failed");
                }
//update stock quantity
                const row = form.closest("tr");

                row.querySelector(".current-stock").textContent =
                    data.currentStock;

                const status = row.querySelector(".stock-status");

                status.textContent = data.status;

                status.className = data.lowStock
                    ? "stock-status low-stock"
                    : "stock-status sufficient-stock";

                button.textContent = "Updated";
//handling error and restoring update button
            } catch (error) {
                alert(error.message);
                button.textContent = "Update";
            } finally {
                button.disabled = false;
            }
        });
    });
//initialize weekly inventory countdown
    const timer = document.getElementById("weekly-timer");
    const submitButton = document.getElementById("submit-week-button");

    if (!timer || !submitButton) {
        return;
    }

    const nextSubmission = Number(timer.dataset.nextSubmission);

    if (!Number.isFinite(nextSubmission)) {
        timer.textContent = "Timer unavailable";
        return;
    }

    if (nextSubmission === 0) {
        timer.textContent = "Not Started";
        timer.style.color = "#666";
        submitButton.disabled = true;
        return;
    }
//control submission button and remaining time
    function updateTimer() {

        const remaining = Math.max(
            0,
            Math.ceil((nextSubmission - Date.now()) / 1000)
        );

        const minutes = Math.floor(remaining / 60);
        const seconds = remaining % 60;

        if (remaining > 0) {

            timer.textContent =
                String(minutes).padStart(2, "0") + ":" +
                String(seconds).padStart(2, "0");

            timer.style.color = "#d97706";
            submitButton.disabled = true;

        } else {

            timer.textContent = "Ready";
            timer.style.color = "#166534";
            submitButton.disabled = false;

            clearInterval(interval);
        }
    }
//updates countdown
    const interval = setInterval(updateTimer, 1000);

    updateTimer();
});