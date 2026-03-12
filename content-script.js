// Function to extract text from a cell, handling any level of nesting
function extractCellText(cell) {
  if (!cell) return '';
  
  // Get all text nodes that are actual content (not just whitespace)
  const textNodes = getTextNodes(cell);
  
  // If we found multiple distinct text nodes, separate them
  if (textNodes.length > 1) {
    return textNodes.join(' | ');
  }
  
  // Single or no text node, return as-is
  return cell.textContent.trim();
}

// Helper function to get all meaningful text nodes
function getTextNodes(element) {
  const texts = [];
  const walker = document.createTreeWalker(
    element,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode: function(node) {
        // Only accept text nodes that have actual content (not just whitespace)
        const text = node.textContent.trim();
        if (text.length > 0) {
          // Check if this text node is in a visible element
          const parent = node.parentElement;
          if (parent && window.getComputedStyle(parent).display !== 'none') {
            return NodeFilter.FILTER_ACCEPT;
          }
        }
        return NodeFilter.FILTER_SKIP;
      }
    }
  );
  
  let node;
  while (node = walker.nextNode()) {
    const text = node.textContent.trim();
    if (text && !texts.includes(text)) {
      texts.push(text);
    }
  }
  
  return texts;
}

// Function to extract data from a specific element by ID
function extractTableData(elementId) {
  const element = document.getElementById(elementId);
  
  if (!element) {
    return null;
  }
  
  // NEW: Check if the element itself is a table
  let tables;
  if (element.tagName.toLowerCase() === 'table') {
    // Element IS the table - wrap it in an array for consistent processing
    tables = [element];
  } else {
    // Element is a container - find all tables within it
    tables = element.querySelectorAll('table');
  }
  
  if (tables.length === 0) {
    // Try to extract from list elements (ul/li) for non-table structures
    const listItems = element.querySelectorAll('li');
    if (listItems.length > 0) {
      return extractFromList(element, elementId);
    }
    console.info(`No tables found in element: ${elementId}`);
    return null;
  }
  
  const extractedData = [];
  
  tables.forEach((table, tableIndex) => {
    // ... rest of your existing code stays the same
    const tableData = {
      id: elementId,
      tableIndex: tableIndex,
      headers: [],
      rows: []
    };
    
    // Extract headers
    const headerCells = table.querySelectorAll('thead th, thead td');
    if (headerCells.length > 0) {
      headerCells.forEach(cell => {
        tableData.headers.push(extractCellText(cell));
      });
    } else {
      const firstRow = table.querySelector('tr');
      if (firstRow) {
        const cells = firstRow.querySelectorAll('th, td');
        cells.forEach(cell => {
          tableData.headers.push(extractCellText(cell));
        });
      }
    }
    
    let bodyRows = table.querySelectorAll('tbody tr');
    if (bodyRows.length === 0) {
      const allRows = Array.from(table.querySelectorAll('tr'));
      bodyRows = tableData.headers.length > 0 ? allRows.slice(1) : allRows;
    }
    
    bodyRows.forEach(row => {
      const rowData = [];
      const cells = row.querySelectorAll('td, th');
      
      cells.forEach(cell => {
        rowData.push(extractCellText(cell));
      });
      
      if (rowData.length > 0) {
        tableData.rows.push(rowData);
      }
    });
    
    if (tableData.rows.length > 0 || tableData.headers.length > 0) {
      extractedData.push(tableData);
    }
  });
  
  return extractedData.length > 0 ? extractedData : null;
}

// Function to extract data from list structures (for elements with -listUl)
function extractFromList(element, elementId) {
  const listItems = element.querySelectorAll('li');
  
  if (listItems.length === 0) {
    return null;
  }
  
  const tableData = {
    id: elementId,
    tableIndex: 0,
    headers: ['Item'],
    rows: []
  };
  
  listItems.forEach(item => {
    // Check if list item contains a table
    const nestedTable = item.querySelector('table');
    if (nestedTable) {
      const cells = nestedTable.querySelectorAll('td, th');
      const rowData = [];
      cells.forEach(cell => {
        rowData.push(extractCellText(cell));
      });
      if (rowData.length > 0) {
        tableData.rows.push(rowData);
      }
    } else {
      // Extract text from list item
      const text = extractCellText(item);
      if (text.length > 0) {
        tableData.rows.push([text]);
      }
    }
  });
  
  return tableData.rows.length > 0 ? [tableData] : null;
}

// Function to wait for an element to appear in the DOM
function waitForElement(elementId, timeout = 10000) {
  return new Promise((resolve, reject) => {
    // First check if element already exists
    const element = document.getElementById(elementId);
    if (element) {
      console.log(`✓ Element found immediately: ${elementId}`);
      resolve(element);
      return;
    }
    
    console.log(`⏳ Waiting for element: ${elementId}`);
    
    // Set up MutationObserver to watch for element
    const observer = new MutationObserver(() => {
      const element = document.getElementById(elementId);
      if (element) {
        console.log(`✓ Element found after waiting: ${elementId}`);
        observer.disconnect();
        resolve(element);
      }
    });
    
    // Start observing
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
    
    // Set timeout
    setTimeout(() => {
      observer.disconnect();
      console.log(`✗ Element not found within timeout: ${elementId}`);
      resolve(null); // Don't reject, just return null
    }, timeout);
  });
}

// Function to extract all specified elements with waiting
async function extractAllData() {
  const elementIds = [
    '__xmlview8--idCCPTable',
    '__xmlview1--idCCPTable',
    '__xmlview2--idCCPTable',
    '__xmlview3--idCCPTable',
    '__xmlview4--idCCPTable',
    '__xmlview4--idIconTabBar-content',
    'application-ZServiceOrder-approve-component---worklist--idMandatoryTable-listUl',
    'application-ZServiceOrder-approve-component---worklist--idMandatoryTable',
    '__xmlview4--idIconTabBar-content',
    '__xmlview1--idAllTable',
    '__xmlview1--catalogTable',
    '__xmlview1--resolvedCatalogTable',
    '__xmlview1--pendingCatalogTable',
    '__xmlview1--negativeCatalogTable',
    '__xmlview3--idAllTable',
    '__xmlview3--catalogTable',
    '__xmlview3--resolvedCatalogTable',
    '__xmlview3--pendingCatalogTable',
    '__xmlview3--serviceOrderTabBar-content',
    '__xmlview5--idAllTable',
    '__xmlview5--catalogTable',
    '__xmlview5--resolvedCatalogTable',
    '__xmlview5--pendingCatalogTable',
    '__xmlview5--negativeCatalogTable',
    '__xmlview15--idProductsTable',
    '__xmlview5--idProductsTable',
    '__xmlview3--idProductsTable',
    '__xmlview1--idProductsTable',
    'application-ZSettlements-inventory-component---worklist--idInventoryTableAll-listUl'
  ];
  
  console.log('🔍 Starting extraction...');
  console.log(`📋 Looking for ${elementIds.length} elements`);
  
  const allExtractedData = [];
  let foundCount = 0;
  let notFoundIds = [];
  
  // Try to find at least one element first
  console.log('⏳ Waiting for page to load...');
  await Promise.race([
    waitForElement(elementIds, 5000),
    // <!--citation:1-->
    waitForElement(elementIds, 5000), 
    // <!--citation:2-->
    waitForElement(elementIds, 5000) 
  ]);
  
  // Now try to extract from all elements
  for (const id of elementIds) {
    const element = document.getElementById(id);
    
    if (element) {
      console.log(`✓ Found element: ${id}`);
      const data = extractTableData(id);
      
      if (data && data.length > 0) {
        allExtractedData.push(...data);
        foundCount++;
        console.log(`  ↳ Extracted ${data.length} table(s)`);
      } else {
        console.log(`  ↳ Element exists but contains no extractable data`);
      }
    } else {
      notFoundIds.push(id);
      console.log(`✗ Element not found: ${id}`);
    }
  }
  
  console.log('\n📊 Extraction Summary:');
  console.log(`✓ Found elements: ${elementIds.length - notFoundIds.length}/${elementIds.length}`);
  console.log(`✓ Elements with data: ${foundCount}`);
  console.log(`✓ Total tables extracted: ${allExtractedData.length}`);
  
  if (notFoundIds.length > 0) {
    console.log(`\n✗ Missing elements (${notFoundIds.length}):`);
    notFoundIds.forEach(id => console.log(`  - ${id}`));
  }
  
  return {
    data: allExtractedData,
    foundCount: foundCount,
    totalSearched: elementIds.length,
    notFoundIds: notFoundIds
  };
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  
  // Handle extractData action
  if (request.action === 'extractData') {
    console.log('📨 Received extraction request');
    
    extractAllData().then(result => {
      const { data, foundCount, totalSearched, notFoundIds } = result;
      
      if (data.length > 0) {
        sendResponse({ 
          success: true, 
          data: data,
          message: `Successfully extracted ${data.length} table(s) from ${foundCount} element(s)`
        });
      } else {
        let errorMsg = `No data found. Searched ${totalSearched} elements.`;
        if (notFoundIds.length === totalSearched) {
          errorMsg += ' None of the target elements exist on this page. Make sure you are on the correct page.';
        } else if (notFoundIds.length > 0) {
          errorMsg += ` Found ${totalSearched - notFoundIds.length} elements but they contained no table data.`;
        }
        
        sendResponse({ 
          success: false, 
          data: [],
          message: errorMsg,
          debug: {
            notFoundIds: notFoundIds,
            foundCount: foundCount
          }
        });
      }
    }).catch(error => {
      console.error('❌ Error extracting data:', error);
      sendResponse({ 
        success: false, 
        data: [],
        message: 'Error: ' + error.message
      });
    });
    
    return true; // Keep message channel open for async response
  }
  
  // Handle copyData action
  if (request.action === 'copyData') {
    console.log('📋 Received copy request');
    
    extractAllData().then(result => {
      if (result.data.length > 0) {
        // Combine all tables
        const allRows = [];
        result.data.forEach(table => {
          if (table.headers.length > 0) allRows.push(table.headers);
          allRows.push(...table.rows);
          allRows.push([]);  // Empty row between tables
        });
        
        const tsvContent = allRows.map(row => row.join('\t')).join('\n');
        navigator.clipboard.writeText(tsvContent)
          .then(() => {
            sendResponse({ success: true, message: 'Data copied to clipboard!' });
          })
          .catch(err => {
            sendResponse({ success: false, message: 'Copy failed: ' + err.message });
          });
      } else {
        sendResponse({ success: false, message: 'No data to copy' });
      }
    }).catch(error => {
      sendResponse({ success: false, message: 'Error: ' + error.message });
    });
    
    return true; // Keep message channel open for async response
  }
  
});

// Function to create and download Excel file using SheetJS
function downloadAsExcel(extractedData) {
  // Create a new workbook
  const wb = XLSX.utils.book_new();
  
  // Process each extracted table
  extractedData.forEach((tableData, index) => {
    // Combine headers and rows into array of arrays
    const allRows = [];
    
    if (tableData.headers.length > 0) {
      allRows.push(tableData.headers);
    }
    
    allRows.push(...tableData.rows);
    
    // Create worksheet from array of arrays
    const ws = XLSX.utils.aoa_to_sheet(allRows);
    
    // Generate sheet name (max 31 chars for Excel)
    let sheetName = tableData.id.substring(0, 25) + '_' + index;
    sheetName = sheetName.replace(/[:\\/?*\[\]]/g, '_'); // Remove invalid chars
    
    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  });
  
  // Write and download the file
  XLSX.writeFile(wb, "extracted_data.xlsx");
}

// Function to copy data in tab-separated format (Excel-compatible)
function copyDataForExcel(tableData) {
  // Combine headers and rows
  const allRows = [tableData.headers, ...tableData.rows];
  
  // Convert to tab-separated values (TSV) - Excel's native paste format
  const tsvContent = allRows
    .map(row => row.join('\t'))  // Tabs separate columns
    .join('\n');                  // Newlines separate rows
  
  // Copy to clipboard
  navigator.clipboard.writeText(tsvContent)
    .then(() => {
      console.log('✓ Data copied to clipboard!');
      alert('Data copied! You can now paste directly into Excel.');
    })
    .catch(err => {
      console.error('Failed to copy:', err);
      // Fallback method
      fallbackCopy(tsvContent);
    });
}

// Fallback copy method for older browsers
function fallbackCopy(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
  alert('Data copied!');
}