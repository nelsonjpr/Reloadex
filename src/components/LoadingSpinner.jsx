import React from 'react';
import { motion } from 'framer-motion';

const LoadingSpinner = ({ message = 'Cargando...' }) => {
  return (
    <div className="app-screen relative flex min-h-screen items-center justify-center overflow-hidden">
      <div className="relative flex flex-col items-center gap-5">
        <motion.div
          initial={{ scale: 0.65, rotate: -12, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 170, damping: 14 }}
          className="relative"
        >
          <motion.img
            src="/logo-ui.png?v=2"
            alt=""
            className="relative h-20 w-20 rounded-2xl object-cover ring-1 ring-white/25"
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          />
        </motion.div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/60">
          {message}
        </p>
        <div className="h-1 w-28 overflow-hidden rounded-full bg-white/10">
          <motion.div
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-fuchsia-400 to-violet-300"
            initial={{ scaleX: 0.1 }}
            animate={{ scaleX: [0.1, 0.9, 0.1] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
      </div>
    </div>
  );
};

export default LoadingSpinner;
