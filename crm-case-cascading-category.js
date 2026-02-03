// ============================================
// CRM Web Resource - Multiple Form Functions
// Contains: 
//   1. Case Cascading (onLoadCaseForm)
//   2. Payment Invoice Calculator (onLoadPaymentForm)
//   3. Payment Grid Command Bar Hiding (onLoadPaymentGrid)
// ============================================

// ============================================
// 1. CASE FORM - Cascading Category → Sub Category
// Function to call: onLoadCaseForm
// ============================================

function onLoadCaseForm(executionContext) {

    var formContext;
    if (executionContext && executionContext.getFormContext) {
        formContext = executionContext.getFormContext();
    } else if (typeof Xrm !== "undefined" && Xrm.Page) {
        formContext = Xrm.Page;
    } else {
        console.error("ERROR: Could not get form context.");
        return;
    }

    // Category to Sub-Category Mapping
    var categoryMapping = {
        311880000: [
            { value: 311880000, text: "Invoice Issue - Incorrect Amount" },
            { value: 311880001, text: "Invoice Issue - Duplicate Invoice Request" },
            { value: 311880002, text: "Invoice Issue - Missing Invoice" }
        ],
        311880001: [
            { value: 311880003, text: "Payment Issue - Payment applied to wrong invoice" },
            { value: 311880004, text: "Payment Issue - Payment Proof Issue" },
            { value: 311880005, text: "Payment Issue - Payment Status reflecting incorrectly" }
        ],
        311880002: [
            { value: 311880006, text: "Document Upload Issue - Incorrect Document Upload" }
        ],
        311880003: [
            { value: 311880007, text: "Portal Glitches - Login Issue" }
        ],
        311880004: [
            { value: 311880008, text: "General Queries - Miscellaneous" }
        ]
    };

    function filterSubCategories() {
        var categoryAttr = formContext.getAttribute("aahl_casecategory");
        var subCategoryControl = formContext.getControl("aahl_casesubcategory");

        if (!categoryAttr || !subCategoryControl) return;

        var selectedCategory = categoryAttr.getValue();
        subCategoryControl.clearOptions();

        if (selectedCategory === null) {
            subCategoryControl.setDisabled(true);
            subCategoryControl.addOption({ value: -1, text: "-- Select Category First --" });
        } else {
            subCategoryControl.setDisabled(false);
            var subCategories = categoryMapping[selectedCategory];
            if (subCategories && subCategories.length > 0) {
                subCategories.forEach(function (item) {
                    subCategoryControl.addOption({ value: item.value, text: item.text });
                });
            }
        }
    }

    filterSubCategories();

    var categoryAttr = formContext.getAttribute("aahl_casecategory");
    if (categoryAttr) {
        categoryAttr.addOnChange(function () {
            var subCatAttr = formContext.getAttribute("aahl_casesubcategory");
            if (subCatAttr) subCatAttr.setValue(null);
            filterSubCategories();
        });
    }

    console.log("✅ Case Form - Category cascading initialized");
}


// ============================================
// 2. PAYMENT FORM - Invoice Total Calculator
// Function to call: onLoadPaymentForm
// ============================================

function onLoadPaymentForm(executionContext) {

    var formContext;
    if (executionContext && executionContext.getFormContext) {
        formContext = executionContext.getFormContext();
    } else if (typeof Xrm !== "undefined" && Xrm.Page) {
        formContext = Xrm.Page;
    } else {
        console.error("ERROR: Could not get form context.");
        return;
    }

    console.log("✅ Payment Form OnLoad initialized");

    // Check if fields already have values - skip calculation if they do
    var invoiceTotalAttr = formContext.getAttribute("aahl_invoicetotalamount");
    var amountPendingAttr = formContext.getAttribute("aahl_amountpending");

    var invoiceTotal = invoiceTotalAttr ? invoiceTotalAttr.getValue() : null;
    var amountPending = amountPendingAttr ? amountPendingAttr.getValue() : null;

    // Only trigger recalculate if Invoice Total is empty, null, or 0
    if (invoiceTotal === null || invoiceTotal === 0) {
        console.log("📝 Invoice Total is empty - triggering recalculate...");
        clickRecalculateButton("aahl_invoicetotalamount");
    } else {
        console.log("✅ Invoice Total already has value: ₹" + invoiceTotal.toLocaleString('en-IN') + " - skipping");
    }

    monitorInvoiceSubgrid(formContext);
}

/**
 * Click the Recalculate button for a rollup/calculated field
 * First clicks the icon to show the button, then clicks the Recalculate button
 */
function clickRecalculateButton(fieldName) {

    var retryCount = 0;
    var maxRetries = 10;

    function tryClick() {
        retryCount++;

        // Multiple ways to find the recalculate icon
        var recalculateIcon =
            document.querySelector('[data-id="' + fieldName + '-calculated-icon"]') ||
            document.querySelector('[aria-label="Show Recalculate"]') ||
            document.querySelector('[id*="' + fieldName + '-calculated-icon"]') ||
            document.querySelector('[id*="calculated-icon"][id*="' + fieldName + '"]');

        if (!recalculateIcon) {
            if (retryCount < maxRetries) {
                console.log("⏳ Recalculate icon not found (attempt " + retryCount + "/" + maxRetries + "), retrying...");
                setTimeout(tryClick, 1000);
            } else {
                console.log("❌ Recalculate icon not found after " + maxRetries + " attempts");
            }
            return;
        }

        // Click the icon to reveal the Recalculate button
        recalculateIcon.click();
        console.log("🔄 Clicked recalculate icon for " + fieldName);

        // Step 2: Wait a moment, then find and click the actual Recalculate button
        setTimeout(function () {
            // The button ID ends with "calculatedButton" - search by ID pattern
            var recalculateButton =
                document.querySelector('[id*="' + fieldName + '"][id*="calculatedButton"]') ||
                document.querySelector('[id*="calculatedButton"]') ||
                document.querySelector('button[id*="calculatedButton"]');

            if (recalculateButton) {
                recalculateButton.click();
                console.log("✅ Clicked Recalculate button for " + fieldName);
            } else {
                // Fallback: Try to find by text content
                var allButtons = document.querySelectorAll('button');
                allButtons.forEach(function (btn) {
                    if (btn.textContent.trim().toLowerCase() === 'recalculate') {
                        btn.click();
                        console.log("✅ Clicked Recalculate button (by text) for " + fieldName);
                    }
                });
            }
        }, 500);
    }

    // Start trying after form loads
    setTimeout(tryClick, 2000);
}

function calculateInvoiceTotals(formContext) {

    var subgridName = "Invoices";
    var subgridControl = formContext.getControl(subgridName);

    if (!subgridControl) {
        setTimeout(function () { calculateInvoiceTotals(formContext); }, 1000);
        return;
    }

    var grid = subgridControl.getGrid();
    if (!grid) {
        setTimeout(function () { calculateInvoiceTotals(formContext); }, 1000);
        return;
    }

    var rows = grid.getRows();
    var invoiceTotal = 0;

    rows.forEach(function (row) {
        var data = row.getData();
        var entity = data.getEntity();
        var totalAmountAttr = entity.attributes.get("totalamount");
        if (totalAmountAttr) {
            var amount = totalAmountAttr.getValue();
            if (amount && !isNaN(amount)) {
                invoiceTotal += amount;
            }
        }
    });

    console.log("💰 Invoice Total: ₹" + invoiceTotal.toLocaleString('en-IN'));

    var invoiceTotalAttr = formContext.getAttribute("aahl_invoicetotalamount");
    if (invoiceTotalAttr) {
        invoiceTotalAttr.setValue(invoiceTotal);
    }

    calculateAmountPending(formContext, invoiceTotal);
}

function calculateAmountPending(formContext, invoiceTotal) {

    var amountPaidAttr = formContext.getAttribute("aahl_amountpaid");
    var amountPaid = amountPaidAttr ? (amountPaidAttr.getValue() || 0) : 0;

    var amountPending = Math.max(0, invoiceTotal - amountPaid);

    var amountPendingAttr = formContext.getAttribute("aahl_amountpending");
    if (amountPendingAttr) {
        amountPendingAttr.setValue(amountPending);
    }

    console.log("📊 Total=₹" + invoiceTotal.toLocaleString('en-IN') +
        ", Paid=₹" + amountPaid.toLocaleString('en-IN') +
        ", Pending=₹" + amountPending.toLocaleString('en-IN'));
}

function monitorInvoiceSubgrid(formContext) {

    var subgridControl = formContext.getControl("Invoices");

    if (!subgridControl) {
        setTimeout(function () { monitorInvoiceSubgrid(formContext); }, 1000);
        return;
    }

    subgridControl.addOnLoad(function () {
        setTimeout(function () { calculateInvoiceTotals(formContext); }, 500);
    });

    var amountPaidAttr = formContext.getAttribute("aahl_amountpaid");
    if (amountPaidAttr) {
        amountPaidAttr.addOnChange(function () {
            var invoiceTotalAttr = formContext.getAttribute("aahl_invoicetotalamount");
            var invoiceTotal = invoiceTotalAttr ? (invoiceTotalAttr.getValue() || 0) : 0;
            calculateAmountPending(formContext, invoiceTotal);
        });
    }

    console.log("👀 Monitoring Invoices subgrid");
}

function recalculateInvoiceTotals(executionContext) {
    var formContext;
    if (executionContext && executionContext.getFormContext) {
        formContext = executionContext.getFormContext();
    } else if (typeof Xrm !== "undefined" && Xrm.Page) {
        formContext = Xrm.Page;
    }
    if (formContext) calculateInvoiceTotals(formContext);
}


// ============================================
// 3. PAYMENT GRID - Hide Command Bar Buttons for Non-Admins
// Function to call: onLoadPaymentGrid
// Use on: HomePageGrid (View page) for aahl_paymentproofs
// ============================================

function onLoadPaymentGrid(executionContext) {

    console.log("🔧 Payment Grid OnLoad - Checking user role...");

    // Check if user is Admin
    isUserAdmin().then(function (isAdmin) {
        if (isAdmin) {
            console.log("✅ User is Admin - showing all command bar buttons");
        } else {
            console.log("🔒 User is NOT Admin - hiding command bar buttons");
            hideCommandBarButtons();
        }
    });
}

/**
 * Check if current user has Admin role
 * Update the ADMIN_ROLE_NAME to match your actual admin role name
 */
function isUserAdmin() {
    return new Promise(function (resolve) {

        // List of admin role names (case-insensitive match)
        var ADMIN_ROLES = [
            "System Administrator",
            "System Customizer",
            "Admin",
            "Administrator"
        ];

        try {
            var userRoles = Xrm.Utility.getGlobalContext().userSettings.roles;
            var isAdmin = false;

            userRoles.forEach(function (role) {
                var roleName = role.name.toLowerCase();
                ADMIN_ROLES.forEach(function (adminRole) {
                    if (roleName.indexOf(adminRole.toLowerCase()) !== -1) {
                        isAdmin = true;
                    }
                });
            });

            console.log("User roles:", Array.from(userRoles).map(function (r) { return r.name; }));
            resolve(isAdmin);

        } catch (error) {
            console.error("Error checking user roles:", error);
            resolve(false); // Default to non-admin if error
        }
    });
}

/**
 * Hide command bar buttons except Back/Navigation
 */
function hideCommandBarButtons() {

    // List of button IDs/labels to hide
    var buttonsToHide = [
        "Focused view",
        "Show Chart",
        "Delete",
        "Refresh",
        "Visualize this view",
        "Email a Link",
        "Flow",
        "Run Report",
        "Excel Templates",
        "More commands",
        "OverflowButton"
    ];

    function hideButtons() {
        // Find the command bar
        var commandBar = document.querySelector('[data-lp-id*="commandbar-HomePageGrid:aahl_paymentproofs"]');

        if (!commandBar) {
            console.log("⏳ Command bar not found, retrying...");
            setTimeout(hideButtons, 500);
            return;
        }

        // Find all list items (buttons) in the command bar
        var allButtons = commandBar.querySelectorAll('li[role="presentation"], li[role="menuitem"]');

        allButtons.forEach(function (button) {
            var buttonLabel = button.getAttribute('aria-label') ||
                button.getAttribute('title') ||
                button.textContent || '';

            var shouldHide = buttonsToHide.some(function (hideLabel) {
                return buttonLabel.toLowerCase().indexOf(hideLabel.toLowerCase()) !== -1;
            });

            if (shouldHide) {
                button.style.display = 'none';
                console.log("  🚫 Hidden: " + buttonLabel);
            }
        });

        console.log("✅ Command bar buttons hidden for non-admin user");
    }

    // Run after a short delay to ensure DOM is ready
    setTimeout(hideButtons, 1000);

    // Also observe for dynamic changes
    var observer = new MutationObserver(function () {
        hideButtons();
    });

    var targetNode = document.body;
    if (targetNode) {
        observer.observe(targetNode, { childList: true, subtree: true });
    }
}
