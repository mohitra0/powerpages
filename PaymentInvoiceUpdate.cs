using System;
using Microsoft.Xrm.Sdk;
using Microsoft.Crm.Sdk.Messages;

namespace AAHL.CustPay.Plugins.Plugins.PaymentInvoice
{
    /// <summary>
    /// Plugin to trigger CalculateRollupField for Invoice Total Amount
    /// 
    /// Register 3 times:
    /// 
    /// 1. Associate - When invoice added to subgrid
    /// 2. Disassociate - When invoice removed from subgrid  
    /// 3. Update on aahl_paymentproofs - When Amount Paid changes
    /// </summary>
    public class PaymentInvoiceUpdate : IPlugin
    {
        public void Execute(IServiceProvider serviceProvider)
        {
            IPluginExecutionContext context = (IPluginExecutionContext)serviceProvider.GetService(typeof(IPluginExecutionContext));
            IOrganizationServiceFactory serviceFactory = (IOrganizationServiceFactory)serviceProvider.GetService(typeof(IOrganizationServiceFactory));
            IOrganizationService service = serviceFactory.CreateOrganizationService(context.UserId);
            ITracingService tracingService = (ITracingService)serviceProvider.GetService(typeof(ITracingService));

            try
            {
                tracingService.Trace("PaymentInvoiceUpdate - Message: " + context.MessageName);

                // Handle Associate/Disassociate (subgrid add/remove)
                if (context.MessageName == "Associate" || context.MessageName == "Disassociate")
                {
                    HandleAssociateDisassociate(context, service, tracingService);
                    return;
                }

                // Handle Update on Payment Proof (when Amount Paid changes)
                if (context.MessageName == "Update" && context.PrimaryEntityName == "aahl_paymentproofs")
                {
                    Entity target = (Entity)context.InputParameters["Target"];
                    
                    // Only proceed if aahl_amountpaid was updated
                    if (target.Contains("aahl_amountpaid"))
                    {
                        tracingService.Trace("Amount Paid changed - triggering rollup calculation");
                        TriggerRollupCalculation(service, tracingService, target.Id);
                    }
                    return;
                }
            }
            catch (Exception ex)
            {
                tracingService.Trace("Error: " + ex.Message);
                throw new InvalidPluginExecutionException("Error in PaymentInvoiceUpdate: " + ex.Message, ex);
            }
        }

        /// <summary>
        /// Handle Associate/Disassociate for subgrid
        /// </summary>
        private void HandleAssociateDisassociate(IPluginExecutionContext context, IOrganizationService service, ITracingService tracingService)
        {
            Relationship relationship = (Relationship)context.InputParameters["Relationship"];
            string relationshipName = relationship.SchemaName;

            tracingService.Trace("Relationship: " + relationshipName);

            // UPDATE THIS: Change to your actual relationship name
            // You can find it in the subgrid settings or relationship definition
            if (!relationshipName.Contains("invoice") && !relationshipName.Contains("Invoice"))
            {
                tracingService.Trace("Not invoice relationship, skipping");
                return;
            }

            EntityReference target = (EntityReference)context.InputParameters["Target"];
            EntityReferenceCollection relatedEntities = (EntityReferenceCollection)context.InputParameters["RelatedEntities"];

            // Find Payment Proof ID
            if (target.LogicalName == "aahl_paymentproofs")
            {
                TriggerRollupCalculation(service, tracingService, target.Id);
            }
            else
            {
                foreach (EntityReference relatedRef in relatedEntities)
                {
                    if (relatedRef.LogicalName == "aahl_paymentproofs")
                    {
                        TriggerRollupCalculation(service, tracingService, relatedRef.Id);
                    }
                }
            }
        }

        /// <summary>
        /// Call CalculateRollupField
        /// </summary>
        private void TriggerRollupCalculation(IOrganizationService service, ITracingService tracingService, Guid paymentProofId)
        {
            tracingService.Trace("Triggering CalculateRollupField for: " + paymentProofId);

            CalculateRollupFieldRequest request = new CalculateRollupFieldRequest
            {
                Target = new EntityReference("aahl_paymentproofs", paymentProofId),
                FieldName = "aahl_invoicetotalamount"
            };

            service.Execute(request);
            tracingService.Trace("Rollup calculation completed");
        }
    }
}
