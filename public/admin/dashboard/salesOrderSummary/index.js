// you can modify the code to suit your needs
window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem("token");
    const form = document.querySelector("#summaryFilterForm"); 
    const tbody = document.querySelector('#summaryTable tbody'); 
    const thead = document.querySelector('#summaryTable thead tr');
    const messageDiv = document.getElementById('message');
    const applyFiltersButton = form.querySelector('button[type="submit"]');
    function displayMessage(message, isError = true) {
        if (!messageDiv) {
            console.error("Message div with ID 'message' not found.");
            return;
        }
        messageDiv.textContent = message;
        messageDiv.className = `message ${isError ? 'error' : 'success'}`;
        messageDiv.style.display = 'block';
    }
    function clearMessage() {
        if (messageDiv) {
            messageDiv.textContent = '';
            messageDiv.style.display = 'none';
            messageDiv.className = 'message';
        }
    }
    const dynamicHeaders = {
        'Overall Summary': [
            { key: 'summaryType', label: 'Summary Type' },
            { key: 'totalRevenue', label: 'Total Revenue', numeric: true },
            { key: 'totalOrders', label: 'Total Orders', numeric: true },
            { key: 'totalQuantitySold', label: 'Total Quantity Sold', numeric: true },
            { key: 'averageOrderValue', label: 'Avg. Order Value', numeric: true },
            { key: 'averageQuantityPerOrder', label: 'Avg. Qty/Order', numeric: true },
            { key: 'memberCount', label: 'Member Count', numeric: true },
            { key: 'productCount', label: 'Product Count', numeric: true }
        ],
        'By Member': [
            { key: 'summaryType', label: 'Summary Type' },
            { key: 'memberId', label: 'Member ID' },
            { key: 'username', label: 'Username' },
            { key: 'memberGender', label: 'Gender' },
            { key: 'memberAge', label: 'Age' },
            { key: 'totalRevenue', label: 'Total Spending', numeric: true },
            { key: 'totalOrders', label: 'Total Orders', numeric: true },
            { key: 'totalQuantitySold', label: 'Total Quantity Sold', numeric: true },
            { key: 'averageOrderValue', label: 'Avg. Order Value', numeric: true },
            { key: 'productCount', label: 'Unique Products', numeric: true }
        ],
        'By Product': [
            { key: 'summaryType', label: 'Summary Type' },
            { key: 'productId', label: 'Product ID' },
            { key: 'productName', label: 'Product Name' },
            { key: 'productType', label: 'Product Type' },
            { key: 'totalRevenue', label: 'Total Sales', numeric: true },
            { key: 'totalQuantitySold', label: 'Total Units Sold', numeric: true },
            { key: 'totalOrders', label: 'Total Orders', numeric: true },
            { key: 'memberCount', label: 'Unique Members', numeric: true },
            { key: 'averageOrderValue', label: 'Avg. Sale Value', numeric: true }
        ],
        'By Gender': [
            { key: 'summaryType', label: 'Summary Type' },
            { key: 'memberGender', label: 'Gender' },
            { key: 'totalRevenue', label: 'Total Spending', numeric: true },
            { key: 'totalOrders', label: 'Total Orders', numeric: true },
            { key: 'memberCount', label: 'Member Count', numeric: true },
            { key: 'productCount', label: 'Product Count', numeric: true }
        ],
        'By Order Status': [
            { key: 'summaryType', label: 'Summary Type' },
            { key: 'orderStatus', label: 'Order Status' },
            { key: 'totalOrders', label: 'Total Orders', numeric: true },
            { key: 'totalRevenue', label: 'Total Revenue', numeric: true },
            { key: 'totalQuantitySold', label: 'Total Quantity Sold', numeric: true }
        ]
    };
    async function fetchSalesOrderSummary() {
        clearMessage();
        if (!tbody || !thead || !form || !applyFiltersButton) {
            console.error("One or more dashboard display/form elements are missing in HTML. Check HTML IDs.");
            displayMessage("Dashboard elements are missing. Ensure correct HTML is loaded.", true);
            if (applyFiltersButton) applyFiltersButton.disabled = true;
            return;
        }
        tbody.innerHTML = '<tr><td colspan="16">Loading data...</td></tr>'; 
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
                    'Authorization': `Bearer ${token}`
                }
            });
            if (!response.ok) {
                const errorBody = await response.json();
                throw new Error(errorBody.error || `Failed to fetch summary data (Status: ${response.status}).`);
            }
            const { summaryData } = await response.json(); 
            
            tbody.innerHTML = '';
            if (summaryData.length === 0) {
                const defaultColCount = dynamicHeaders['Overall Summary'].length;
                tbody.innerHTML = `<tr><td colspan="${defaultColCount}">No results found for the selected filters.</td></tr>`;
            } else {
                const currentSummaryType = summaryData[0].summaryType;
                const headersToDisplay = dynamicHeaders[currentSummaryType] || dynamicHeaders['Overall Summary'];
                thead.innerHTML = '';
                headersToDisplay.forEach(header => {
                    const th = document.createElement('th');
                    th.textContent = header.label;
                    thead.appendChild(th);
                });
                summaryData.forEach(row => {
                    const tr = document.createElement('tr');
                    headersToDisplay.forEach(header => {
                        const td = document.createElement('td');
                        let value = row[header.key];
                        if (header.numeric && (value !== null && value !== undefined)) {
                            value = parseFloat(value).toFixed(2);
                            if (header.key === 'totalRevenue' || header.key === 'averageOrderValue' || header.key === 'totalSales') {
                                td.textContent = `$${value}`;
                            } else {
                                td.textContent = value;
                            }
                            td.classList.add('numeric');
                        } else {
                            td.textContent = value || 'N/A';
                        }
                        tr.appendChild(td);
                    });
                    tbody.appendChild(tr);
                });
            }
        } catch (error) {
            console.error('Error fetching dashboard summary:', error);
            displayMessage(error.message, true);
            const defaultColCount = dynamicHeaders['Overall Summary'].length;
            tbody.innerHTML = `<tr><td colspan="${defaultColCount}">Error loading data. Please try again.</td></tr>`;
        }
    }
    function handleFormSubmission(event) {
        event.preventDefault(); 
        fetchSalesOrderSummary();
    }
    if (form) {
        form.addEventListener("submit", handleFormSubmission);
    } else {
        console.error("Dashboard form (with ID 'summaryFilterForm') not found. Cannot apply filters.");
        displayMessage("Dashboard form is missing. Cannot apply filters. Ensure correct HTML is loaded.", true);
    }
    fetchSalesOrderSummary();
});