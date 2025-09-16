/// <reference types="vite/client" />

const Env = {
  SOLANA_RPC_URL: import.meta.env.VITE_REACT_APP_SOLANA_RPC_URL || ''
};

export default Env;
