// ============================================
// STATE MANAGEMENT
// ============================================
let fetchedData = [];
let extractedData = [];

// ============================================
// DOM ELEMENTS
// ============================================
const orderInput = document.getElementById('orderNumber');
const urlNumber = document.getElementById('urlNumber');
const statusMessage = document.getElementById('statusMessage');
const dataPreview = document.getElementById('dataPreview');
const previewContent = document.getElementById('previewContent');
const recordCount = document.getElementById('recordCount');

const btnFetch = document.getElementById('btnFetch');
const btnFetchExport = document.getElementById('btnFetchExport');
const btnExtract = document.getElementById('btnExtract');
const btnExtractExport = document.getElementById('btnExtractExport');
const btnCopy = document.getElementById('btnCopy');
const btnCopy2 = document.getElementById('btnCopy2');

// ============================================
// TAB SWITCHING
// ============================================
document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

        tab.classList.add('active');
        document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');

        hideStatus();
        dataPreview.style.display = 'none';
    });
});

// ============================================
// URL PREVIEW UPDATE
// ============================================
orderInput.addEventListener('input', function () {
    const value = this.value.replace(/[^0-9]/g, '');
    this.value = value;
    urlNumber.textContent = value || 'XXXXXXXXXX';
});

orderInput.addEventListener('keypress', function (e) {
    if (e.key === 'Enter' && this.value) {
        fetchData();
    }
});

// ============================================
// STATUS MESSAGES
// ============================================
function showStatus(type, message) {
    statusMessage.className = `status-message status-${type}`;
    statusMessage.style.display = 'flex';

    let icon = '';
    if (type === 'loading') {
        icon = '<div class="spinner"></div>';
    } else if (type === 'success') {
        icon = '✅';
    } else if (type === 'error') {
        icon = '❌';
    } else if (type === 'info') {
        icon = 'ℹ️';
    }

    statusMessage.innerHTML = `${icon}<span>${message}</span>`;
}

function hideStatus() {
    statusMessage.style.display = 'none';
}

// ============================================
// FETCH DATA FROM SAP API
// ============================================
btnFetch.addEventListener('click', fetchData);

async function fetchData() {
    const orderNum = orderInput.value.trim();

    if (!orderNum) {
        showStatus('error', 'Please enter a ticket number');
        return;
    }

    const url = `https://ifbwebdpprd.ifbserv.com:44300/sap/opu/odata/sap/ZUI002_SRV/Headers('${orderNum}')/Update1`;

    showStatus('loading', 'Fetching data...');
    btnFetch.disabled = true;
    btnFetchExport.disabled = true;

    try {
        const response = await fetch(url, {
            method: 'GET',
            credentials: 'include', // Include cookies for authentication
            headers: {
                'Accept': 'application/xml'
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const xmlText = await response.text();
        fetchedData = parseXML(xmlText);

        if (fetchedData.length > 0) {
            showStatus('success', `Found ${fetchedData.length} record(s)`);
            btnFetchExport.disabled = false;
            btnCopy.disabled = false;  // ← Add this line
            showPreview(fetchedData);
        } else {
            showStatus('error', 'No data found in response');
        }

    } catch (error) {
        console.error('Fetch error:', error);

        if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
            showStatus('error', 'Network error. Make sure you are logged into SAP portal.');
        } else {
            showStatus('error', `Error: ${error.message}`);
        }
    } finally {
        btnFetch.disabled = false;
    }
}

// ============================================
// XML PARSING (from website logic)
// ============================================
function parseXML(xmlString) {
    let cleanXML = xmlString.trim();

    if (!cleanXML.startsWith('<?xml')) {
        cleanXML = '<?xml version="1.0" encoding="UTF-8"?>' + cleanXML;
    }

    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(cleanXML, 'text/xml');

    const parseError = xmlDoc.getElementsByTagName('parsererror');
    if (parseError.length > 0) {
        console.log('Parse error, trying alternative method...');
        return parseXMLAlternative(xmlString);
    }

    const entries = xmlDoc.getElementsByTagName('entry');
    const allData = [];

    for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const data = extractData(entry);
        allData.push(data);
    }

    if (allData.length === 0) {
        const properties = xmlDoc.getElementsByTagName('m:properties');
        if (properties.length > 0) {
            const data = extractDataFromProperties(properties[0]);
            allData.push(data);
        }
    }

    return allData;
}

function parseXMLAlternative(xmlString) {
    const allData = [];

    const entryRegex = /<entry[\s\S]*?<\/entry>/gi;
    const entries = xmlString.match(entryRegex) || [];

    if (entries.length === 0) {
        const data = extractDataRegex(xmlString);
        if (data.orderId) {
            allData.push(data);
        }
    } else {
        entries.forEach(entry => {
            const data = extractDataRegex(entry);
            allData.push(data);
        });
    }

    return allData;
}

function extractData(entry) {
    const getValue = (tagName) => {
        const elements = entry.getElementsByTagName('d:' + tagName);
        if (elements.length > 0) {
            return elements[0].textContent || '';
        }
        return '';
    };

    return {
        orderId: getValue('OrderId'),
        customerId: getValue('CustomerId'),
        customerName: getValue('CustomerName'),
        customerAddress: getValue('CustomerAddress'),
        customerPin: getValue('CustomerPin'),
        customerPhone: getValue('CustomerTelephone'),
        alternatePhone: getValue('CustomerAlternateNo'),
        productDesc: getValue('ProductDesc') || getValue('ProductId'),
        modelName: getValue('ModelName'),
        status: getValue('StatusText'),
        createdDate: formatDate(getValue('CallBookingDate') || getValue('LastChangedAt')),
        appointmentDate: formatDate(getValue('ActualAppointment') || getValue('Appointmentdate')),
        technician: getValue('TechnicianName'),
        source: getValue('CallMedium'),
        callPriority: getValue('CallPriority'),
        isCallMade: getValue('CallAttemptFailedFlag') || 'N/A',
        callStatus: getValue('StatusCode'),
        callDetails: getValue('StatusReasonText') || getValue('RepeatCallReasonText') || ''
    };
}

function extractDataFromProperties(properties) {
    const getValue = (tagName) => {
        const elements = properties.getElementsByTagName('d:' + tagName);
        if (elements.length > 0) {
            return elements[0].textContent || '';
        }
        return '';
    };

    return {
        orderId: getValue('OrderId'),
        customerId: getValue('CustomerId'),
        customerName: getValue('CustomerName'),
        customerAddress: getValue('CustomerAddress'),
        customerPin: getValue('CustomerPin'),
        customerPhone: getValue('CustomerTelephone'),
        alternatePhone: getValue('CustomerAlternateNo'),
        productDesc: getValue('ProductDesc') || getValue('ProductId'),
        modelName: getValue('ModelName'),
        status: getValue('StatusText'),
        createdDate: formatDate(getValue('CallBookingDate') || getValue('LastChangedAt')),
        appointmentDate: formatDate(getValue('ActualAppointment') || getValue('Appointmentdate')),
        technician: getValue('TechnicianName'),
        source: getValue('CallMedium'),
        callPriority: getValue('CallPriority'),
        isCallMade: getValue('CallAttemptFailedFlag') || 'N/A',
        callStatus: getValue('StatusCode'),
        callDetails: getValue('StatusReasonText') || getValue('RepeatCallReasonText') || ''
    };
}

function extractDataRegex(xmlString) {
    const getValue = (tagName) => {
        const regex = new RegExp(`<d:${tagName}[^>]*>([^<]*)<\/d:${tagName}>`, 'i');
        const match = xmlString.match(regex);
        return match ? match[1].trim() : '';
    };

    return {
        orderId: getValue('OrderId'),
        customerId: getValue('CustomerId'),
        customerName: getValue('CustomerName'),
        customerAddress: getValue('CustomerAddress'),
        customerPin: getValue('CustomerPin'),
        customerPhone: getValue('CustomerTelephone'),
        alternatePhone: getValue('CustomerAlternateNo'),
        productDesc: getValue('ProductDesc') || getValue('ProductId'),
        modelName: getValue('ModelName'),
        status: getValue('StatusText'),
        createdDate: formatDate(getValue('CallBookingDate') || getValue('LastChangedAt')),
        appointmentDate: formatDate(getValue('ActualAppointment') || getValue('Appointmentdate')),
        technician: getValue('TechnicianName'),
        source: getValue('CallMedium'),
        callPriority: getValue('CallPriority'),
        isCallMade: getValue('CallAttemptFailedFlag') || 'N/A',
        callStatus: getValue('StatusCode'),
        callDetails: getValue('StatusReasonText') || getValue('RepeatCallReasonText') || ''
    };
}

function formatDate(dateString) {
    if (!dateString || dateString === 'null') return 'N/A';

    if (/^\d{14}$/.test(dateString)) {
        const year = dateString.substring(0, 4);
        const month = dateString.substring(4, 6);
        const day = dateString.substring(6, 8);
        return `${day}-${month}-${year}`;
    }

    if (dateString.includes('T')) {
        const date = new Date(dateString);
        if (!isNaN(date)) {
            return date.toLocaleDateString('en-GB');
        }
    }

    return dateString;
}

// ============================================
// PREVIEW DATA
// ============================================
function showPreview(data) {
    dataPreview.style.display = 'block';
    recordCount.textContent = data.length;

    previewContent.innerHTML = data.slice(0, 5).map(item => `
    <div class="data-item">
      <strong>${item.orderId || 'N/A'}</strong> - ${item.customerName || 'Unknown'}<br>
      📍 ${item.customerPin || 'N/A'} | 📞 ${item.customerPhone || 'N/A'}<br>
      🔧 ${item.productDesc || 'N/A'} | 📊 ${item.status || 'N/A'}
    </div>
  `).join('');

    if (data.length > 5) {
        previewContent.innerHTML += `<div class="data-item" style="text-align: center; color: #888;">
      ... and ${data.length - 5} more records
    </div>`;
    }
}

// ============================================
// EXPORT TO EXCEL
// ============================================
btnFetchExport.addEventListener('click', () => exportToExcel(fetchedData, 'service_order'));
btnExtractExport.addEventListener('click', () => exportToExcel(extractedData, 'extracted_data'));

function exportToExcel(data, filenamePrefix) {
    if (!data || data.length === 0) {
        showStatus('error', 'No data to export');
        return;
    }

    const headers = [
        'Order', 'CustomerId', 'Customer', 'Address', 'Pincode',
        'Phone', 'Alternate Phone', 'Product', 'Machine', 'Status',
        'Created Date', 'Appointment Date', 'Technician', 'Source',
        'Call Priority', 'Is Call Made', 'Call Status', 'Call Details'
    ];

    const rows = data.map(item => [
        item.orderId,
        item.customerId,
        item.customerName,
        item.customerAddress,
        item.customerPin,
        item.customerPhone,
        item.alternatePhone,
        item.productDesc,
        item.modelName,
        item.status,
        item.createdDate,
        item.appointmentDate,
        item.technician,
        item.source,
        item.callPriority,
        item.isCallMade,
        item.callStatus,
        item.callDetails
    ]);

    const worksheetData = [headers, ...rows];

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);

    // Auto-fit column widths
    const colWidths = headers.map((header, i) => {
        const maxLength = Math.max(
            header.length,
            ...rows.map(row => (row[i] != null ? String(row[i]).length : 0))
        );
        return { wch: Math.min(maxLength + 2, 50) };
    });
    worksheet['!cols'] = colWidths;

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Service Orders');

    const filename = `${filenamePrefix}_${formatFilenameDate()}.xlsx`;
    XLSX.writeFile(workbook, filename);

    showStatus('success', `Exported to ${filename}`);
}

function formatFilenameDate() {
    const date = new Date();
    const options = {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    };
    return new Intl.DateTimeFormat('en-GB', options)
        .format(date)
        .replace(/\//g, '-')
        .replace(',', '')
        .replace(/\s+/g, '_');
}

// ============================================
// EXTRACT FROM PAGE (existing functionality)
// ============================================
btnExtract.addEventListener('click', extractFromPage);

async function extractFromPage() {
    showStatus('loading', 'Extracting from page...');
    btnExtract.disabled = true;
    btnExtractExport.disabled = true;
    btnCopy2.disabled = true;

    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        chrome.tabs.sendMessage(tab.id, { action: 'extractData' }, (response) => {
            btnExtract.disabled = false;

            if (chrome.runtime.lastError) {
                showStatus('error', 'Cannot access this page. Try refreshing.');
                return;
            }

            if (response && response.success) {
                // Convert extracted table data to our format
                extractedData = convertExtractedData(response.data);

                showStatus('success', response.message);
                btnExtractExport.disabled = false;
                btnCopy.disabled = false;
                btnCopy2.disabled = false;

                if (extractedData.length > 0) {
                    showPreview(extractedData);
                }
            } else {
                showStatus('error', response?.message || 'Extraction failed');
            }
        });
    } catch (error) {
        showStatus('error', 'Error: ' + error.message);
        btnExtract.disabled = false;
    }
}

// Convert extracted table data to standard format
function convertExtractedData(tableDataArray) {
    const result = [];

    tableDataArray.forEach(table => {
        table.rows.forEach(row => {
            // Try to map columns to our standard format
            const item = {
                orderId: row[0] || '',
                customerId: row[1] || '',
                customerName: row[2] || '',
                customerAddress: row[3] || '',
                customerPin: row[4] || '',
                customerPhone: row[5] || '',
                alternatePhone: row[6] || '',
                productDesc: row[7] || '',
                modelName: row[8] || '',
                status: row[9] || '',
                createdDate: row[10] || '',
                appointmentDate: row[11] || '',
                technician: row[12] || '',
                source: row[13] || '',
                callPriority: row[14] || '',
                isCallMade: row[15] || '',
                callStatus: row[16] || '',
                callDetails: row[17] || ''
            };
            result.push(item);
        });
    });

    return result;
}

// ============================================
// COPY TO CLIPBOARD
// ============================================
// btnCopy.addEventListener('click', copyToClipboard);

// async function copyToClipboard() {
//   if (extractedData.length === 0) {
//     showStatus('error', 'No data to copy');
//     return;
//   }

//   try {
//     const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

//     chrome.tabs.sendMessage(tab.id, { action: 'copyData' }, (response) => {
//       if (response && response.success) {
//         showStatus('success', 'Copied to clipboard!');
//       } else {
//         showStatus('error', response?.message || 'Copy failed');
//       }
//     });
//   } catch (error) {
//     showStatus('error', 'Error: ' + error.message);
//   }
// }

// ============================================
// COPY TO CLIPBOARD (Fixed version)
// ============================================
btnCopy.addEventListener('click', copyToClipboard);
btnCopy2.addEventListener('click', copyToClipboard);

async function copyToClipboard() {
    // Use extractedData if available, otherwise use fetchedData
    const dataToCopy = extractedData.length > 0 ? extractedData : fetchedData;

    if (!dataToCopy || dataToCopy.length === 0) {
        showStatus('error', 'No data to copy');
        return;
    }

    // Build TSV (Tab-Separated Values) for Excel paste
    const headers = [
        'Order', 'CustomerId', 'Customer', 'Address', 'Pincode',
        'Phone', 'Alternate Phone', 'Product', 'Machine', 'Status',
        'Created Date', 'Appointment Date', 'Technician', 'Source',
        'Call Priority', 'Is Call Made', 'Call Status', 'Call Details'
    ];

    const rows = dataToCopy.map(item => [
        item.orderId || '',
        item.customerId || '',
        item.customerName || '',
        item.customerAddress || '',
        item.customerPin || '',
        item.customerPhone || '',
        item.alternatePhone || '',
        item.productDesc || '',
        item.modelName || '',
        item.status || '',
        item.createdDate || '',
        item.appointmentDate || '',
        item.technician || '',
        item.source || '',
        item.callPriority || '',
        item.isCallMade || '',
        item.callStatus || '',
        item.callDetails || ''
    ]);

    // Create TSV content
    const tsvContent = [
        headers.join('\t'),
        ...rows.map(row => row.join('\t'))
    ].join('\n');

    // Try multiple copy methods
    const success = await copyText(tsvContent);

    if (success) {
        showStatus('success', 'Copied to clipboard! Paste in Excel.');
    } else {
        showStatus('error', 'Copy failed. Try the Export Excel button instead.');
    }
}

// Robust copy function with multiple fallbacks
async function copyText(text) {
    // Method 1: Modern Clipboard API with focus handling
    try {
        // Focus the window first
        window.focus();
        await navigator.clipboard.writeText(text);
        return true;
    } catch (err) {
        console.log('Clipboard API failed, trying fallback...', err);
    }

    // Method 2: execCommand fallback
    try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        textarea.style.top = '-9999px';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();

        const success = document.execCommand('copy');
        document.body.removeChild(textarea);

        if (success) return true;
    } catch (err) {
        console.log('execCommand failed:', err);
    }

    // Method 3: Using a hidden input (another fallback)
    try {
        const input = document.createElement('input');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        input.value = text;
        document.body.appendChild(input);
        input.select();
        input.setSelectionRange(0, text.length);

        const success = document.execCommand('copy');
        document.body.removeChild(input);

        if (success) return true;
    } catch (err) {
        console.log('Input fallback failed:', err);
    }

    return false;
}