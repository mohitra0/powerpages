/**
 * Invoice List Export to Excel
 * This script adds export functionality to extract data from Power Pages grid
 */

(function() {
    'use strict';

    // Wait for the page to load
    document.addEventListener('DOMContentLoaded', function() {
        initializeExport();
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

        console.log('Export functionality initialized');
    }

    function exportToExcel() {
        // Wait a bit for the grid to be fully loaded
        setTimeout(() => {
            try {
                const gridData = extractGridData();
                
                if (!gridData || gridData.length === 0) {
                    alert('No data available to export. Please wait for the list to load.');
                    return;
                }

                // Create Excel file
                createExcelFile(gridData);
            } catch (error) {
                console.error('Export failed:', error);
                alert('Failed to export data. Please try again.');
            }
        }, 500);
    }

    function extractGridData() {
        const data = [];
        
        // Try to find the grid container
        const gridContainer = document.querySelector('pages-grid') || 
                            document.querySelector('[role="grid"]') ||
                            document.querySelector('.dataGrid');

        if (!gridContainer) {
            console.error('Grid container not found');
            return data;
        }

        // Find the header row
        const headerRow = gridContainer.querySelector('[role="row"][data-row-type="header"]') ||
                         gridContainer.querySelector('thead tr') ||
                         gridContainer.querySelector('[role="row"]:first-child');
        
        // Extract headers
        let headers = [];
        if (headerRow) {
            const headerCells = headerRow.querySelectorAll('[role="columnheader"], th, [role="gridcell"]');
            headers = Array.from(headerCells).map(cell => {
                // Get the text content, clean it up
                let text = cell.textContent.trim();
                // Remove any sorting indicators or icons
                text = text.replace(/[▲▼↑↓]/g, '').trim();
                return text;
            }).filter(h => h.length > 0);
        }

        if (headers.length === 0) {
            console.warn('No headers found, using generic headers');
        }

        // Extract data rows
        const dataRows = gridContainer.querySelectorAll('[role="row"][data-row-type="data"]') ||
                        gridContainer.querySelectorAll('tbody tr') ||
                        gridContainer.querySelectorAll('[role="row"]:not([data-row-type="header"])');

        dataRows.forEach((row, index) => {
            // Skip header rows
            if (row.querySelector('[role="columnheader"]') || row.querySelector('th')) {
                return;
            }

            const cells = row.querySelectorAll('[role="gridcell"], td');
            if (cells.length > 0) {
                const rowData = {};
                
                cells.forEach((cell, cellIndex) => {
                    const headerName = headers[cellIndex] || `Column ${cellIndex + 1}`;
                    let cellValue = cell.textContent.trim();
                    
                    // Clean up cell value
                    cellValue = cellValue.replace(/\s+/g, ' ').trim();
                    
                    rowData[headerName] = cellValue;
                });

                // Only add row if it has data
                if (Object.values(rowData).some(val => val.length > 0)) {
                    data.push(rowData);
                }
            }
        });

        console.log(`Extracted ${data.length} rows with ${headers.length} columns`);
        return data;
    }

    function createExcelFile(data) {
        if (data.length === 0) {
            alert('No data to export');
            return;
        }

        // Convert to CSV format (Excel-compatible)
        const headers = Object.keys(data[0]);
        let csv = headers.map(h => `"${h}"`).join(',') + '\n';

        data.forEach(row => {
            const values = headers.map(header => {
                const value = row[header] || '';
                // Escape quotes and wrap in quotes
                return `"${value.replace(/"/g, '""')}"`;
            });
            csv += values.join(',') + '\n';
        });

        // Create Blob and download
        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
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
            
            console.log('Export completed successfully');
            alert(`Export completed! File saved as ${fileName}`);
        } else {
            alert('Your browser does not support file downloads');
        }
    }

    // Also try to initialize if DOM is already loaded
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        setTimeout(initializeExport, 1000);
    }
})();

