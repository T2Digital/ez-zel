import React, { useEffect, useMemo, useRef } from 'react';

interface TradingViewChartProps {
    card: {
        symbol?: string;
        interval?: string;
        theme?: string;
        showToolbar?: boolean;
        heightClass?: string;
        locale?: string;
    };
}

export const TradingViewChart: React.FC<TradingViewChartProps> = ({ card }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const symbol = card?.symbol || "BINANCE:BTCUSDT";
    const interval = card?.interval || "60";
    const showToolbar = card?.showToolbar ?? true;
    const heightClass = card?.heightClass || "w-full md:w-[600px] h-[400px]";
    const locale = card?.locale || "ar_AE";

    const containerId = useMemo(
        () => `tv_chart_${Math.random().toString(36).substring(2, 9)}`,
        []
    );

    useEffect(() => {
        if (!containerRef.current) return;
        let disposed = false;
        containerRef.current.innerHTML = '';

        const initWidget = () => {
            if (disposed || !(window as any).TradingView || !containerRef.current) return;
            new (window as any).TradingView.widget({
                autosize: true,
                symbol,
                interval,
                timezone: "Africa/Cairo",
                theme: card?.theme === 'light' ? 'light' : 'dark',
                style: "1",
                locale,
                enable_publishing: false,
                hide_top_toolbar: !showToolbar,
                hide_side_toolbar: !showToolbar,
                hide_legend: false,
                allow_symbol_change: true,
                save_image: true,
                container_id: containerId,
            });
        };

        const existingScript = document.getElementById('tradingview-tv-js') as HTMLScriptElement | null;
        if ((window as any).TradingView) {
            initWidget();
        } else if (existingScript) {
            existingScript.addEventListener('load', initWidget, { once: true });
        } else {
            const script = document.createElement('script');
            script.id = 'tradingview-tv-js';
            script.src = 'https://s3.tradingview.com/tv.js';
            script.async = true;
            script.onload = initWidget;
            document.body.appendChild(script);
        }

        return () => {
            disposed = true;
            if (containerRef.current) {
                containerRef.current.innerHTML = '';
            }
        };
    }, [symbol, interval, showToolbar, locale, card?.theme, containerId]);

    return (
        <div className={`mt-2 rounded-[22px] p-1 ${heightClass} bg-[#000000]/95 border border-blue-500/30 shadow-[0_0_30px_rgba(59,130,246,0.15)] overflow-hidden relative flex flex-col`}>
            <div className="px-3 py-1.5 border-b border-blue-500/20 bg-blue-500/10 flex items-center justify-between text-[11px] font-mono text-blue-300">
                <span>TRADINGVIEW LIVE // {symbol}</span>
                <span className="flex items-center gap-1.5 text-emerald-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> LIVE FEED
                </span>
            </div>
            <div id={containerId} ref={containerRef} className="w-full flex-1" />
        </div>
    );
};
