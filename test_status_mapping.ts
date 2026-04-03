// Diagnostic script to test status mapping
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

// Test various status responses to see how they're mapped
const testStatusMapping = () => {
  const completedPattern = /(completed|complete|finished|done|success|full|finish|delivered|successful|filled|processed|fulfilled)/;
  const processingPattern = /(processing|inprogress|pending|awaiting|ready|active|orderplaced|queued|shipped|shipping|starting|running)/;
  const partialPattern = /(partial|partiallycompleted|partially)/;
  const failedPattern = /(cancelled|canceled|rejected|refunded|failed|error|fail|canceledbyuser|notfound|missing|expired|voided|declined)/;

  // Test cases that might come from providers
  const testCases = [
    { status: "Completed", expected: "completed" },
    { status: "completed", expected: "completed" },
    { status: "COMPLETED", expected: "completed" },
    { status: "Complete", expected: "completed" },
    { status: "Finished", expected: "completed" },
    { status: "Success", expected: "completed" },
    { status: "Delivered", expected: "completed" },
    { status: "Processed", expected: "completed" },
    { status: "Fulfilled", expected: "completed" },
    { status: "Processing", expected: "processing" },
    { status: "In Progress", expected: "processing" },
    { status: "Pending", expected: "processing" },
    { status: "Awaiting", expected: "processing" },
    { status: "Queued", expected: "processing" },
    { status: "Running", expected: "processing" },
    { status: "Partial", expected: "partial" },
    { status: "Partially Completed", expected: "partial" },
    { status: "Cancelled", expected: "cancelled" },
    { status: "Failed", expected: "failed" },
    { status: "Error", expected: "failed" },
    { status: "Rejected", expected: "failed" },
    { status: "1", expected: "completed" }, // Numeric status codes
    { status: "0", expected: "processing" },
    { status: "2", expected: "failed" },
    { status: "100", expected: "completed" },
    { status: "50", expected: "partial" }
  ];

  console.log("Testing Status Mapping:");
  console.log("=====================");

  testCases.forEach(testCase => {
    const rawStatusSource = testCase.status;
    const rawStatus = rawStatusSource.toLowerCase().replace(/[^a-z0-9]/g, '');
    let newStatus = "processing"; // Default status

    console.log(`Input: "${rawStatusSource}"`);

    // Apply the same logic as in sync_orders
    if (completedPattern.test(rawStatusSource.toLowerCase()) || rawStatus === '1' || rawStatus === '100') {
      newStatus = 'completed';
    } else if (partialPattern.test(rawStatusSource.toLowerCase()) || rawStatus === '50') {
      newStatus = 'partial';
    } else if (failedPattern.test(rawStatusSource.toLowerCase()) || rawStatus === '2') {
      newStatus = ['cancelled', 'canceled', 'rejected', 'canceledbyuser', 'expired', 'voided', 'declined'].includes(rawStatus) ? 'cancelled' : (rawStatus === 'refunded' ? 'refunded' : 'failed');
    } else if (processingPattern.test(rawStatusSource.toLowerCase()) || rawStatus === '0') {
      if (['pending', 'orderplaced', 'queued', 'ready', '0', 'starting'].includes(rawStatus)) {
        newStatus = 'pending';
      } else {
        newStatus = (rawStatus === 'in_progress' || rawStatus === 'inprogress') ? 'in_progress' : 'processing';
      }
    }

    const passed = newStatus === testCase.expected;
    console.log(`  Expected: ${testCase.expected}, Got: ${newStatus} ${passed ? '✅' : '❌'}`);
    if (!passed) {
      console.log(`  MISMATCH DETECTED!`);
    }
  });
};

// Run the test
testStatusMapping();

console.log("\nIf any tests failed, there may be an issue with status mapping.");