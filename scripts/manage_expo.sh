#!/bin/bash

# Enhanced Expo process management script for multiple instances
# Supports dynamic port management and multi-directory development

# Default configuration
DEFAULT_PORT=8081
PORT_RANGE_START=8081
PORT_RANGE_END=8100
DEFAULT_WEB_MODE=false

# Get unique project identifier from directory path
get_project_id() {
    local dir_path="$(pwd)"
    # Create a short hash of the directory path
    local hash=$(echo "$dir_path" | md5sum | cut -c1-8)
    # Get directory name for readability
    local dir_name=$(basename "$dir_path")
    # Sanitize directory name
    local clean_name=$(echo "$dir_name" | tr '[:upper:]' '[:lower:]' | sed 's/[^a-z0-9]/_/g')
    # Combine for unique but readable identifier
    echo "${clean_name}_${hash}"
}

# Generate unique file names for this project instance
PROJECT_ID=$(get_project_id)
PID_FILE="expo_server_${PROJECT_ID}.pid"
LOG_FILE="expo_output_${PROJECT_ID}.log"
PORT_FILE="expo_port_${PROJECT_ID}.txt"

# Parse command line arguments
PORT=""
WEB_MODE=false
COMMAND=""

parse_args() {
    while [[ $# -gt 0 ]]; do
        case $1 in
            --port)
                PORT="$2"
                shift 2
                ;;
            --web)
                WEB_MODE=true
                shift
                ;;
            -*)
                echo "Unknown option: $1"
                exit 1
                ;;
            *)
                if [ -z "$COMMAND" ]; then
                    COMMAND="$1"
                else
                    # Additional argument for target (PID or project name)
                    TARGET="$1"
                fi
                shift
                ;;
        esac
    done
}

# Find available port starting from given port or random in range
find_available_port() {
    local start_port="$1"
    
    if [ -n "$start_port" ]; then
        # Start from specified port
        local port=$start_port
        while [ $port -le $PORT_RANGE_END ]; do
            if ! lsof -i :$port >/dev/null 2>&1; then
                echo $port
                return
            fi
            port=$((port + 1))
        done
        echo "No available port found in range $start_port-$PORT_RANGE_END" >&2
        exit 1
    else
        # Random port in range
        local attempts=0
        while [ $attempts -lt 50 ]; do
            local port=$((RANDOM % ($PORT_RANGE_END - $PORT_RANGE_START + 1) + $PORT_RANGE_START))
            if ! lsof -i :$port >/dev/null 2>&1; then
                echo $port
                return
            fi
            attempts=$((attempts + 1))
        done
        echo "No available port found after 50 attempts" >&2
        exit 1
    fi
}

# Get port for this project
get_project_port() {
    if [ -f "$PORT_FILE" ]; then
        cat "$PORT_FILE"
    else
        echo ""
    fi
}

# Get all running Expo instances
get_all_instances() {
    local instances=()
    for pid_file in expo_server_*.pid; do
        if [ -f "$pid_file" ]; then
            local project_id=${pid_file#expo_server_}
            project_id=${project_id%.pid}
            local pid=$(cat "$pid_file")
            
            if ps -p $pid >/dev/null 2>&1; then
                local port=""
                local port_file="expo_port_${project_id}.txt"
                if [ -f "$port_file" ]; then
                    port=$(cat "$port_file")
                fi
                instances+=("$project_id:$pid:$port")
            fi
        fi
    done
    echo "${instances[@]}"
}

# Find available port and check for conflicts
setup_port() {
    local requested_port="$PORT"
    local target_port="$requested_port"
    
    # Check if port is already in use by another process
    if [ -n "$target_port" ]; then
        if lsof -i :$target_port >/dev/null 2>&1; then
            echo "Port $target_port is already in use by another process" >&2
            exit 1
        fi
    else
        # Find random available port
        target_port=$(find_available_port "")
    fi
    
    echo $target_port > "$PORT_FILE"
    echo "$target_port"
}

# Start Expo server
start_server() {
    echo "Starting Expo server for project: $PROJECT_ID"
    
    # Check if already running
    if [ -f "$PID_FILE" ]; then
        PID=$(cat "$PID_FILE")
        if ps -p $PID > /dev/null 2>&1; then
            local current_port=$(get_project_port)
            echo "Expo server is already running for $PROJECT_ID"
            echo "PID: $PID, Port: ${current_port:-unknown}"
            exit 1
        else
            echo "Stale PID file found, removing..."
            rm -f "$PID_FILE" "$PORT_FILE"
        fi
    fi
    
    # Setup port
    local port=$(setup_port)
    echo "Using port: $port"
    
    # Build expo command
    local expo_cmd="npx expo start --clear"
    if [ "$WEB_MODE" = true ]; then
        expo_cmd="$expo_cmd --web"
    fi
    if [ -n "$port" ] && [ "$port" != "$DEFAULT_PORT" ]; then
        expo_cmd="$expo_cmd --port $port"
    fi
    
    echo "Starting server..."
    nohup $expo_cmd > "$LOG_FILE" 2>&1 &
    PID=$!
    echo $PID > "$PID_FILE"
    
    # Wait and check if it started successfully
    sleep 3
    if ! ps -p $PID > /dev/null 2>&1; then
        echo "Expo server failed to start. Check log file: $LOG_FILE"
        rm -f "$PID_FILE" "$PORT_FILE"
        exit 1
    fi
    
    echo "Expo server started successfully!"
    echo "Project: $PROJECT_ID"
    echo "PID: $PID"
    echo "Port: $port"
    echo "Log file: $LOG_FILE"
}

# Stop server(s)
stop_server() {
    local target="$1"
    
    if [ -z "$target" ]; then
        # Stop this project's server
        if [ ! -f "$PID_FILE" ]; then
            echo "No Expo server PID file found for $PROJECT_ID"
            exit 1
        fi
        
        PID=$(cat "$PID_FILE")
        if ps -p $PID > /dev/null 2>&1; then
            echo "Stopping Expo server for $PROJECT_ID (PID: $PID)..."
            kill $PID
            sleep 2
            
            if ps -p $PID > /dev/null 2>&1; then
                echo "Force killing Expo server..."
                kill -9 $PID
            fi
            
            rm -f "$PID_FILE" "$PORT_FILE"
            echo "Expo server stopped for $PROJECT_ID"
        else
            echo "Expo server for $PROJECT_ID is not running (stale PID file)"
            rm -f "$PID_FILE" "$PORT_FILE"
        fi
    else
        # Stop specific instance by PID or project name
        local found=false
        local instances=($(get_all_instances))
        
        for instance in "${instances[@]}"; do
            IFS=':' read -r project_id pid port <<< "$instance"
            
            if [ "$project_id" = "$target" ] || [ "$pid" = "$target" ]; then
                found=true
                echo "Stopping Expo server for $project_id (PID: $pid)..."
                kill $pid
                sleep 2
                
                if ps -p $pid > /dev/null 2>&1; then
                    echo "Force killing Expo server..."
                    kill -9 $pid
                fi
                
                rm -f "expo_server_${project_id}.pid" "expo_port_${project_id}.txt"
                echo "Expo server stopped for $project_id"
            fi
        done
        
        if [ "$found" = false ]; then
            echo "No running Expo server found for: $target"
            exit 1
        fi
    fi
}

# Restart server
restart_server() {
    local target="$1"
    
    if [ -z "$target" ]; then
        # Restart this project's server
        stop_server
        start_server
    else
        # Restart specific instance
        stop_server "$target"
        # Note: For specific instances, we'd need to store more info to restart them
        echo "To restart a specific instance, use stop then start commands"
    fi
}

# Show status
show_status() {
    local target="$1"
    
    if [ -z "$target" ]; then
        # Show status for this project
        if [ -f "$PID_FILE" ]; then
            PID=$(cat "$PID_FILE")
            if ps -p $PID > /dev/null 2>&1; then
                local port=$(get_project_port)
                echo "Expo server is running for $PROJECT_ID"
                echo "PID: $PID"
                echo "Port: ${port:-unknown}"
                echo "Log file: $LOG_FILE"
                exit 0
            else
                echo "Expo server is not running for $PROJECT_ID (stale PID file)"
                exit 1
            fi
        else
            echo "Expo server is not running for $PROJECT_ID"
            exit 1
        fi
    else
        # Show status for specific instance
        local instances=($(get_all_instances))
        local found=false
        
        for instance in "${instances[@]}"; do
            IFS=':' read -r project_id pid port <<< "$instance"
            
            if [ "$project_id" = "$target" ] || [ "$pid" = "$target" ]; then
                found=true
                echo "Expo server is running for $project_id"
                echo "PID: $pid"
                echo "Port: ${port:-unknown}"
                echo "Log file: expo_output_${project_id}.log"
            fi
        done
        
        if [ "$found" = false ]; then
            echo "No running Expo server found for: $target"
            exit 1
        fi
    fi
}

# List all instances
list_instances() {
    local instances=($(get_all_instances))
    
    if [ ${#instances[@]} -eq 0 ]; then
        echo "No Expo servers running"
        return
    fi
    
    echo "Running Expo servers:"
    echo "─────────────────────────────────────────"
    printf "%-20s %-8s %-8s %s\n" "Project" "PID" "Port" "Log File"
    echo "─────────────────────────────────────────"
    
    for instance in "${instances[@]}"; do
        IFS=':' read -r project_id pid port <<< "$instance"
        printf "%-20s %-8s %-8s %s\n" "$project_id" "$pid" "${port:-unknown}" "expo_output_${project_id}.log"
    done
}

# Show logs
show_logs() {
    local target="$1"
    local log_file=""
    
    if [ -z "$target" ]; then
        # Show logs for this project
        log_file="$LOG_FILE"
    else
        # Show logs for specific project
        log_file="expo_output_${target}.log"
    fi
    
    if [ -f "$log_file" ]; then
        echo "=== Expo Server Logs for ${target:-$PROJECT_ID} ==="
        tail -20 "$log_file"
    else
        echo "No log file found for ${target:-$PROJECT_ID}"
    fi
}

# Show help
show_help() {
    echo "Enhanced Expo Server Management Script"
    echo ""
    echo "Usage: $0 [COMMAND] [OPTIONS] [TARGET]"
    echo ""
    echo "Commands:"
    echo "  start [TARGET]     Start Expo server (for current project or specific)"
    echo "  stop [TARGET]      Stop Expo server (for current project or specific)"
    echo "  restart [TARGET]   Restart Expo server"
    echo "  status [TARGET]    Show server status"
    echo "  list              List all running Expo instances"
    echo "  logs [TARGET]      Show server logs"
    echo ""
    echo "Options:"
    echo "  --port PORT        Specify port (default: random in 8081-8100 range)"
    echo "  --web              Start in web mode"
    echo ""
    echo "TARGET can be:"
    echo "  - Project name (e.g., 'ui_benchmark')"
    echo "  - Process ID (e.g., '12345')"
    echo "  - Omitted for current project"
    echo ""
    echo "Examples:"
    echo "  $0 start --web --port 8082"
    echo "  $0 stop ui_benchmark"
    echo "  $0 list"
    echo "  $0 logs"
}

# Main execution
parse_args "$@"

case "$COMMAND" in
    start)
        start_server
        ;;
    stop)
        stop_server "$TARGET"
        ;;
    restart)
        restart_server "$TARGET"
        ;;
    status)
        show_status "$TARGET"
        ;;
    list)
        list_instances
        ;;
    logs)
        show_logs "$TARGET"
        ;;
    ""|help|--help|-h)
        show_help
        ;;
    *)
        echo "Unknown command: $COMMAND"
        show_help
        exit 1
        ;;
esac