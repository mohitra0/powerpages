/**
 * Invoice List Export to Excel (XLSX Format)
 * This version uses SheetJS library for proper Excel format
 * Include SheetJS before this script: https://cdn.sheetjs.com/xlsx-latest/package/dist/xlsx.full.min.js
 */

(function() {
    'use strict';

    // Load SheetJS library if not already loaded
    function loadSheetJS(callback) {
        if (typeof XLSX !== 'undefined') {
            callback();
            return;
        }

        const script = document.createElement('script');
        script.src = 'https://cdn.sheetjs.com/xlsx-0.20.1/package/dist/xlsx.full.min.js';
        script.onload = callback;
        script.onerror = function() {
            console.error('Failed to load SheetJS library');
            alert('Failed to load Excel library. Using CSV export instead.');
        };
        document.head.appendChild(script);
    }

    // Wait for the page to load
    document.addEventListener('DOMContentLoaded', function() {
        loadSheetJS(initializeExport);
    });

    function initializeExport() {
        // Find the export button
        const exportButton = document.querySelector('.main-btns button.default');
        
        if (!exportButton) {
            console.error('Export button not found');
            return;
        }

        // Add click event listener
        exportButton.addEventListener('click', function(e) {
            e.preventDefault();
            exportToExcel();
        });

        // Add a visual indicator
        exportButton.style.cursor = 'pointer';
        exportButton.title = 'Export list to Excel';
        
        console.log('Excel export functionality initialized');
    }

    function exportToExcel() {
        // Show loading indicator
        const exportButton = document.querySelector('.main-btns button.default');
        const originalText = exportButton.innerHTML;
        exportButton.innerHTML = '⏳ Exporting...';
        exportButton.disabled = true;

        // Wait a bit for the grid to be fully loaded
        setTimeout(() => {
            try {
                const gridData = extractGridData();
                
                if (!gridData || gridData.length === 0) {
                    alert('No data available to export. Please wait for the list to load completely.');
                    exportButton.innerHTML = originalText;
                    exportButton.disabled = false;
                    return;
                }

                // Create Excel file
                if (typeof XLSX !== 'undefined') {
                    createExcelFileXLSX(gridData);
                } else {
                    createExcelFileCSV(gridData);
                }

                exportButton.innerHTML = originalText;
                exportButton.disabled = false;
            } catch (error) {
                console.error('Export failed:', error);
                alert('Failed to export data. Please try again or contact support.');
                exportButton.innerHTML = originalText;
                exportButton.disabled = false;
            }
        }, 500);
    }

    function extractGridData() {
        const data = [];
        
        // Try multiple selectors to find the grid
        const gridContainer = document.querySelector('pages-grid') || 
                            document.querySelector('pages-native-container') ||
                            document.querySelector('[role="grid"]') ||
                            document.querySelector('.dataGrid') ||
                            document.querySelector('[class*="grid"]');

        if (!gridContainer) {
            console.error('Grid container not found');
            return data;
        }

        console.log('Grid container found:', gridContainer);

        // Find all rows
        let allRows = gridContainer.querySelectorAll('[role="row"]');
        
        if (allRows.length === 0) {
            // Try alternative selectors
            allRows = gridContainer.querySelectorAll('tr');
        }

        if (allRows.length === 0) {
            // Try to find by class
            allRows = gridContainer.querySelectorAll('[class*="row"]');
        }

        console.log(`Found ${allRows.length} rows`);

        // Extract headers
        let headers = [];
        const headerRow = Array.from(allRows).find(row => 
            row.querySelector('[role="columnheader"]') || 
            row.querySelector('th') ||
            row.hasAttribute('data-row-type') && row.getAttribute('data-row-type') === 'header'
        );

        if (headerRow) {
            const headerCells = headerRow.querySelectorAll('[role="columnheader"], th, [data-cell-type="header"]');
            headers = Array.from(headerCells).map(cell => {
                let text = cell.textContent.trim();
                // Remove sorting indicators
                text = text.replace(/[▲▼↑↓⬆⬇]/g, '').trim();
                return text;
            }).filter(h => h.length > 0);
        }

        // If no headers found, try to get from first row
        if (headers.length === 0) {
            const firstRow = allRows[0];
            if (firstRow) {
                const cells = firstRow.querySelectorAll('[role="gridcell"], td, [class*="cell"]');
                headers = Array.from(cells).map((cell, idx) => `Column ${idx + 1}`);
            }
        }

        console.log('Headers:', headers);

        // Extract data rows
        allRows.forEach((row, index) => {
            // Skip header rows
            if (row.querySelector('[role="columnheader"]') || row.querySelector('th')) {
                return;
            }

            const cells = row.querySelectorAll('[role="gridcell"], td, [class*="cell"]:not([role="columnheader"])');
            
            if (cells.length > 0) {
                const rowData = {};
                
                cells.forEach((cell, cellIndex) => {
                    const headerName = headers[cellIndex] || `Column ${cellIndex + 1}`;
                    
                    // Try to get clean text content
                    let cellValue = cell.textContent || cell.innerText || '';
                    cellValue = cellValue.trim().replace(/\s+/g, ' ');
                    
                    // Check for links
                    const link = cell.querySelector('a');
                    if (link && link.textContent.trim()) {
                        cellValue = link.textContent.trim();
                    }
                    
                    rowData[headerName] = cellValue;
                });

                // Only add row if it has meaningful data
                if (Object.values(rowData).some(val => val && val.length > 0)) {
                    data.push(rowData);
                }
            }
        });

        console.log(`Extracted ${data.length} data rows`);
        return data;
    }

    function createExcelFileXLSX(data) {
        try {
            // Create a new workbook
            const wb = XLSX.utils.book_new();
            
            // Convert data to worksheet
            const ws = XLSX.utils.json_to_sheet(data);
            
            // Add worksheet to workbook
            XLSX.utils.book_append_sheet(wb, ws, 'Invoices');
            
            // Generate file name
            const fileName = `Invoices_Export_${new Date().toISOString().slice(0, 10)}.xlsx`;
            
            // Write file
            XLSX.writeFile(wb, fileName);
            
            console.log('Excel export completed successfully');
            alert(`✅ Export completed! ${data.length} records exported to ${fileName}`);
        } catch (error) {
            console.error('XLSX export error:', error);
            // Fallback to CSV
            createExcelFileCSV(data);
        }
    }

    function createExcelFileCSV(data) {
        if (data.length === 0) {
            alert('No data to export');
            return;
        }

        // Convert to CSV format
        const headers = Object.keys(data[0]);
        let csv = '\ufeff'; // UTF-8 BOM
        csv += headers.map(h => `"${h}"`).join(',') + '\n';

        data.forEach(row => {
            const values = headers.map(header => {
                const value = (row[header] || '').toString();
                return `"${value.replace(/"/g, '""')}"`;
            });
            csv += values.join(',') + '\n';
        });

        // Create Blob and download
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        
        if (link.download !== undefined) {
            const url = URL.createObjectURL(blob);
            const fileName = `Invoices_Export_${new Date().toISOString().slice(0, 10)}.csv`;
            
            link.setAttribute('href', url);
            link.setAttribute('download', fileName);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            
            console.log('CSV export completed successfully');
            alert(`✅ Export completed! ${data.length} records exported to ${fileName}`);
        } else {
            alert('Your browser does not support file downloads');
        }
    }

    // Also initialize if DOM is already loaded
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        setTimeout(() => loadSheetJS(initializeExport), 1000);
    }
})();

