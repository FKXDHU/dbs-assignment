// Ensure the DOM is fully loaded before executing the script
window.addEventListener('DOMContentLoaded', async function () {
    const token = localStorage.getItem("token"); // Retrieve authentication token
    
    // Select key DOM elements for the form, table, and messages
    const form = document.querySelector("#summaryFilterForm");
    const tbody = document.querySelector('#summaryTable tbody');
    const thead = document.querySelector('#summaryTable thead tr');
    const messageDiv = document.getElementById('message');
    const applyFiltersButton = form ? form.querySelector('button[type="submit"]') : null; // Check if form exists before querying button

    /**
     * Displays a message to the user, styling it as success or error.
     * @param {string} message - The message text.
     * @param {boolean} [isError=true] - True for an error message (red), false for success (green).
     */
    function displayMessage(message, isError = true) {
        if (!messageDiv) {
            console.error("Message div with ID 'message' not found.");
            return;
        }
        messageDiv.textContent = message;
        messageDiv.className = `message ${isError ? 'error' : 'success'}`;
        messageDiv.style.display = 'block';
    }

    /** Clears any displayed messages. */
    function clearMessage() {
        if (messageDiv) {
            messageDiv.textContent = '';
            messageDiv.style.display = 'none';
            messageDiv.className = 'message'; // Reset class
        }
    }

    // Defines the dynamic table headers based on the summary type
    const dynamicHeaders = {
        'Overall Summary': [
            { key: 'summaryType', label: 'Summary Type' },
            { key: 'totalRevenue', label: 'Total Revenue', numeric: true, currency: true },
            { key: 'totalOrders', label: 'Total Orders', numeric: true },
            { key: 'totalQuantitySold', label: 'Total Quantity Sold', numeric: true },
            { key: 'averageOrderValue', label: 'Avg. Order Value', numeric: true, currency: true },
            { key: 'averageQuantityPerOrder', label: 'Avg. Qty/Order', numeric: true },
            { key: 'memberCount', label: 'Member Count', numeric: true },
            { key: 'productCount', label: 'Product Count', numeric: true }
        ],
        'By Member': [
            { key: 'summaryType', label: 'Summary Type' },
            { key: 'memberId', label: 'Member ID' },
            { key: 'username', label: 'Username' },
            { key: 'memberGender', label: 'Gender' },
            { key: 'memberAge', label: 'Age', numeric: true }, // Added numeric for age
            { key: 'totalRevenue', label: 'Total Spending', numeric: true, currency: true },
            { key: 'totalOrders', label: 'Total Orders', numeric: true },
            { key: 'totalQuantitySold', label: 'Total Quantity Sold', numeric: true },
            { key: 'averageOrderValue', label: 'Avg. Order Value', numeric: true, currency: true },
            { key: 'productCount', label: 'Unique Products', numeric: true }
        ],
        'By Product': [
            { key: 'summaryType', label: 'Summary Type' },
            { key: 'productId', label: 'Product ID' },
            { key: 'productName', label: 'Product Name' },
            { key: 'productType', label: 'Product Type' },
            { key: 'totalRevenue', label: 'Total Sales', numeric: true, currency: true },
            { key: 'totalQuantitySold', label: 'Total Units Sold', numeric: true },
            { key: 'totalOrders', label: 'Total Orders', numeric: true },
            { key: 'memberCount', label: 'Unique Members', numeric: true },
            { key: 'averageOrderValue', label: 'Avg. Sale Value', numeric: true, currency: true }
        ],
        'By Gender': [
            { key: 'summaryType', label: 'Summary Type' },
            { key: 'memberGender', label: 'Gender' },
            { key: 'totalRevenue', label: 'Total Spending', numeric: true, currency: true },
            { key: 'totalOrders', label: 'Total Orders', numeric: true },
            { key: 'memberCount', label: 'Member Count', numeric: true },
            { key: 'productCount', label: 'Product Count', numeric: true }
        ],
        'By Order Status': [
            { key: 'summaryType', label: 'Summary Type' },
            { key: 'orderStatus', label: 'Order Status' },
            { key: 'totalOrders', label: 'Total Orders', numeric: true },
            { key: 'totalRevenue', label: 'Total Revenue', numeric: true, currency: true },
            { key: 'totalQuantitySold', label: 'Total Quantity Sold', numeric: true }
        ]
    };

    /**
     * Fetches sales order summary data from the API and updates the table.
     */
    async function fetchSalesOrderSummary() {
        clearMessage(); // Clear previous messages
        
        // Initial check for essential DOM elements
        if (!tbody || !thead || !form) {
            console.error("One or more dashboard display/form elements are missing in HTML. Check HTML IDs.");
            displayMessage("Dashboard elements are missing. Ensure correct HTML is loaded.", true);
            if (applyFiltersButton) applyFiltersButton.disabled = true; // Disable button if form is missing
            return;
        }

        tbody.innerHTML = '<tr><td colspan="100%">Loading data...</td></tr>'; // Show loading message

        // Construct query parameters from the form data
        const formData = new FormData(form);
        const queryParams = new URLSearchParams();
        for (const [key, value] of formData.entries()) {
            if (value !== null && value !== undefined && value !== '') {
                queryParams.append(key, value);
            }
        }
        console.log("Sending query parameters:", queryParams.toString());

        try {
            const response = await fetch(`/dashboard/salesOrderSummary?${queryParams.toString()}`, {
                headers: {
                    'Authorization': `Bearer ${token}` // Attach auth token
                }
            });

            // Handle HTTP errors
            if (!response.ok) {
                const errorBody = await response.json();
                throw new Error(errorBody.error || `Failed to fetch summary data (Status: ${response.status}).`);
            }

            const { summaryData } = await response.json();

            tbody.innerHTML = ''; // Clear loading message

            if (summaryData.length === 0) {
                // If no data, display a "no results" message across all expected columns
                const defaultColCount = dynamicHeaders['Overall Summary'].length;
                tbody.innerHTML = `<tr><td colspan="${defaultColCount}">No results found for the selected filters.</td></tr>`;
            } else {
                // Determine headers based on the first item's summaryType, falling back to 'Overall Summary'
                const currentSummaryType = summaryData[0].summaryType;
                const headersToDisplay = dynamicHeaders[currentSummaryType] || dynamicHeaders['Overall Summary'];
                
                // Update table headers
                thead.innerHTML = '';
                headersToDisplay.forEach(header => {
                    const th = document.createElement('th');
                    th.textContent = header.label;
                    thead.appendChild(th);
                });

                // Populate table body with data
                summaryData.forEach(row => {
                    const tr = document.createElement('tr');
                    headersToDisplay.forEach(header => {
                        const td = document.createElement('td');
                        let value = row[header.key];

                        // Format numeric and currency values
                        if (header.numeric && (value !== null && value !== undefined)) {
                            value = parseFloat(value).toFixed(2);
                            if (header.currency) { // Use the new 'currency' flag
                                td.textContent = `$${value}`;
                            } else {
                                td.textContent = value;
                            }
                            td.classList.add('numeric'); // Add class for right alignment
                        } else {
                            td.textContent = value || 'N/A'; // Display 'N/A' for null/undefined values
                        }
                        tr.appendChild(td);
                    });
                    tbody.appendChild(tr);
                });
            }
        } catch (error) {
            console.error('Error fetching dashboard summary:', error);
            displayMessage(error.message, true); // Display detailed error message to user
            
            // Show a generic error message in the table body
            const defaultColCount = dynamicHeaders['Overall Summary'].length;
            tbody.innerHTML = `<tr><td colspan="${defaultColCount}">Error loading data. Please try again.</td></tr>`;
        }
    }

    /**
     * Handles form submission to prevent default behavior and trigger data fetch.
     * @param {Event} event - The submit event.
     */
    function handleFormSubmission(event) {
        event.preventDefault(); // Prevent default form submission
        fetchSalesOrderSummary(); // Fetch data based on new filters
    }

    // Attach event listener to the form if it exists
    if (form) {
        form.addEventListener("submit", handleFormSubmission);
        // Initial fetch of data when the page loads
        fetchSalesOrderSummary();
    } else {
        console.error("Dashboard form (with ID 'summaryFilterForm') not found. Cannot apply filters.");
        displayMessage("Dashboard form is missing. Cannot apply filters. Ensure correct HTML is loaded.", true);
    }
});