import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Tablet, ArrowRight, CheckCircle2, Loader2, X } from 'lucide-react';

interface PaymentModalProps {
  amount: number;
  type: 'CONSULTATION' | 'SUBSCRIPTION' | 'ORDER';
  orderId?: string;
  onSuccess: (orderId?: string) => void;
  onClose: () => void;
}

const PaymentModal: React.FC<PaymentModalProps> = ({ amount, type, orderId, onSuccess, onClose }) => {
  const [step, setStep] = useState<'SELECT' | 'PROCESSING' | 'SUCCESS'>('SELECT');
  const [method, setMethod] = useState<'AIRTEL' | 'MTN'>('AIRTEL');

  const handlePay = () => {
    setStep('PROCESSING');
    setTimeout(() => {
      setStep('SUCCESS');
      setTimeout(() => {
        onSuccess(orderId);
      }, 2000);
    }, 3000);
  };

  return (
    <div className="payment-overlay glass">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="payment-modal"
      >
        <button className="close-btn" onClick={onClose}><X size={20} /></button>
        
        {step === 'SELECT' && (
          <div className="payment-step">
            <h2>Complete Payment</h2>
            <p className="amount-label">Amount: <span>K{amount.toFixed(2)}</span></p>
            
            <div className="method-selector">
              <button 
                className={`method-card ${method === 'AIRTEL' ? 'active airtel' : ''}`}
                onClick={() => setMethod('AIRTEL')}
              >
                <div className="dot" />
                <span>Airtel Money</span>
              </button>
              <button 
                className={`method-card ${method === 'MTN' ? 'active mtn' : ''}`}
                onClick={() => setMethod('MTN')}
              >
                <div className="dot" />
                <span>MTN Mobile Money</span>
              </button>
            </div>

            <div className="ussd-hint">
              <Tablet size={16} />
              <p>You will receive a prompt on your phone to enter your PIN.</p>
            </div>

            <button className="pay-btn" onClick={handlePay}>
              Pay K{amount} Now <ArrowRight size={18} />
            </button>
          </div>
        )}

        {step === 'PROCESSING' && (
          <div className="payment-step processing">
            <Loader2 className="spinner" size={48} />
            <h3>Waiting for PIN...</h3>
            <p>Please check your phone for the USSD prompt.</p>
          </div>
        )}

        {step === 'SUCCESS' && (
          <div className="payment-step success">
            <motion.div 
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', damping: 10 }}
            >
              <CheckCircle2 color="var(--success)" size={64} />
            </motion.div>
            <h3>Payment Successful!</h3>
            <p>Your {type.toLowerCase()} is now active.</p>
          </div>
        )}
      </motion.div>

      <style>{`
        .payment-overlay {
          position: fixed;
          inset: 0;
          z-index: 100;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: var(--space-md);
          background: rgba(0, 0, 0, 0.4) !important;
        }
        .payment-modal {
          background: var(--card);
          width: 100%;
          max-width: 400px;
          border-radius: var(--radius-lg);
          padding: var(--space-xl);
          position: relative;
          box-shadow: var(--shadow-lg);
        }
        .close-btn {
          position: absolute;
          top: 12px;
          right: 12px;
          opacity: 0.5;
        }
        .payment-step {
          display: flex;
          flex-direction: column;
          gap: var(--space-lg);
          text-align: center;
        }
        .amount-label {
          font-size: 1.125rem;
          opacity: 0.8;
        }
        .amount-label span {
          font-weight: 800;
          color: var(--primary);
        }
        .method-selector {
          display: flex;
          flex-direction: column;
          gap: var(--space-sm);
        }
        .method-card {
          display: flex;
          align-items: center;
          gap: var(--space-md);
          padding: var(--space-md);
          border: 1px solid var(--border);
          border-radius: var(--radius-md);
          font-weight: 700;
          transition: all 0.2s;
        }
        .method-card.active.airtel { border-color: #ed1c24; background: #ed1c2410; }
        .method-card.active.mtn { border-color: #ffcc00; background: #ffcc0010; }
        .dot {
          width: 12px;
          height: 12px;
          border-radius: 50%;
          border: 2px solid var(--border);
        }
        .active .dot {
          background: currentColor;
          border-color: currentColor;
        }
        .ussd-hint {
          display: flex;
          gap: var(--space-sm);
          padding: var(--space-md);
          background: var(--input);
          border-radius: var(--radius-md);
          font-size: 0.8125rem;
          text-align: left;
          opacity: 0.8;
        }
        .pay-btn {
          background: var(--primary);
          color: white;
          padding: 14px;
          border-radius: var(--radius-md);
          font-weight: 700;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }
        .processing .spinner {
          animation: spin 2s linear infinite;
          color: var(--primary);
          margin: 0 auto;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .success h3 { color: var(--success); }
      `}</style>
    </div>
  );
};

export default PaymentModal;
