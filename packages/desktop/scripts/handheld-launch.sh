#!/bin/bash

dir=$(dirname -- "$0")
args=("$@")

if [[ ${GREENLIGHT_HANDHELD_COMPAT:-1} != 0 && -n ${SteamAppId:-} && -n ${GAMESCOPE_WAYLAND_DISPLAY:-} ]]; then
    if [[ ${GREENLIGHT_STEAM_OVERLAY:-0} != 1 && -n ${LD_PRELOAD:-} ]]; then
        read -r -a preload <<< "${LD_PRELOAD//:/ }"
        kept=()
        for lib in "${preload[@]}"; do
            [[ ${lib##*/} == gameoverlayrenderer.so ]] || kept+=("$lib")
        done
        if (( ${#kept[@]} )); then
            LD_PRELOAD=$(IFS=:; printf '%s' "${kept[*]}")
            export LD_PRELOAD
        else
            unset LD_PRELOAD
        fi
    fi

    if [[ ${GREENLIGHT_FONTCONFIG_WORKAROUND:-1} != 0 && ! ${FONTCONFIG_FILE+x} && ! ${FONTCONFIG_PATH+x} ]]; then
        if command -v python3 >/dev/null && command -v fc-cache >/dev/null; then
            if fontconfig=$(python3 "$dir/handheld-fontconfig.py"); then
                export FONTCONFIG_FILE="$fontconfig"
            else
                echo "Greenlight: using the system font configuration; text may not render correctly." >&2
            fi
        else
            echo "Greenlight: python3 and fc-cache are required for the private font cache." >&2
        fi
    fi

    if [[ ${VELA_NPUSR:-} == 1 ]]; then
        angle=auto
        enable=-1
        fullscreen=0
        windowed=0
        scale=0
        for i in "${!args[@]}"; do
            case "${args[$i]}" in
                --use-angle=vulkan) angle=vulkan ;;
                --use-angle|--use-angle=*|--use-gl|--use-gl=*|--disable-gpu) angle=other ;;
                --disable-features=*Vulkan*) angle=other ;;
                --disable-features)
                    if [[ ${args[$((i + 1))]:-} == *Vulkan* ]]; then angle=other; fi ;;
                --enable-features=*) enable=$i ;;
                --enable-features)
                    if [[ -n ${args[$((i + 1))]:-} && ${args[$((i + 1))]} != --* ]]; then
                        enable=$((i + 1))
                    fi ;;
                --fullscreen) fullscreen=1 ;;
                --windowed) windowed=1 ;;
                --force-device-scale-factor|--force-device-scale-factor=*) scale=1 ;;
            esac
        done
        if [[ $angle != other ]]; then
            [[ $angle == vulkan ]] || args+=(--use-angle=vulkan)
            if (( enable >= 0 )); then
                case ",${args[$enable]#*=}," in
                    *,Vulkan,*) ;;
                    *) args[$enable]="${args[$enable]},Vulkan" ;;
                esac
            else
                args+=(--enable-features=Vulkan)
            fi
            if (( !fullscreen && !windowed )); then
                args+=(--fullscreen)
                fullscreen=1
            fi
            if (( fullscreen && !scale )) && command -v xrandr >/dev/null; then
                dimensions=$(LC_ALL=C xrandr --current 2>/dev/null | sed -nE 's/^Screen [0-9]+:.*current ([0-9]+) x ([0-9]+).*/\1 \2/p')
                read -r width height <<< "$dimensions"
                if [[ ${height:-} =~ ^[0-9]+$ ]] && (( height > 720 )); then
                    factor=$(awk -v h="$height" 'BEGIN { s = h / 720; if (s > 2) s = 2; printf "%.2f", s }')
                    args+=("--force-device-scale-factor=$factor")
                fi
            fi
        fi
    fi
fi

exec "$dir/greenlight-desktop.real" "${args[@]}"
